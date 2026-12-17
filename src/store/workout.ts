// A workout in progress, and turning a finished workout into a saved session.
// Pure functions only, so they can be unit-tested in Node.
import { applySession, planSession } from '../engine/program';
import type { Adjustment, Goal, Lift, LoggedGroup, LoggedSet, PlannedGroup, Program } from '../engine/types';

export interface WorkoutSet {
  load: number;
  reps: number;
  rir: number;
  done: boolean;
}

export interface WorkoutGroup {
  plan: PlannedGroup;
  sets: WorkoutSet[];
}

export interface RestState {
  /** When rest ends, in milliseconds since 1970 (clock time, so it survives the phone locking). */
  endsAt: number;
  durationSec: number;
}

export interface ActiveWorkout {
  programId: string;
  dayIndex: number;
  startedAt: string;
  groups: WorkoutGroup[];
  rest: RestState | null;
}

export interface SessionGroup {
  liftId: string;
  liftName: string;
  label: string;
  planned: PlannedGroup;
  sets: LoggedSet[];
}

export interface SessionAdjustment extends Adjustment {
  liftName: string;
  label: string;
}

export interface SessionRecord {
  id: string;
  programId: string;
  programName: string;
  goal: Goal;
  date: string;
  startedAt: string;
  block: number;
  week: number;
  isDeload: boolean;
  dayIndex: number;
  dayName: string;
  groups: SessionGroup[];
  adjustments: SessionAdjustment[];
  /** Estimated max per lift before and after this session. */
  e1rmBefore: Record<string, number>;
  e1rmAfter: Record<string, number>;
}

/** Start the program's next day: every set pre-filled with the planned weight, reps and RIR. */
export function startWorkout(program: Program, nowIso: string): ActiveWorkout {
  return {
    programId: program.id,
    dayIndex: program.nextDayIndex,
    startedAt: nowIso,
    rest: null,
    groups: planSession(program).map((plan) => ({
      plan,
      sets: Array.from({ length: plan.sets }, () => ({ load: plan.load, reps: plan.reps, rir: plan.rir, done: false })),
    })),
  };
}

/**
 * Change one set. A weight change also carries forward to the later sets in the same
 * group that aren't done yet, since you usually keep the same weight for every set.
 */
export function updateSet(w: ActiveWorkout, groupIndex: number, setIndex: number, patch: Partial<WorkoutSet>): ActiveWorkout {
  return {
    ...w,
    groups: w.groups.map((g, gi) => {
      if (gi !== groupIndex) return g;
      return {
        ...g,
        sets: g.sets.map((s, si) => {
          if (si === setIndex) return { ...s, ...patch };
          if (si > setIndex && !s.done && patch.load !== undefined) return { ...s, load: patch.load };
          return s;
        }),
      };
    }),
  };
}

export function countSets(w: ActiveWorkout): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const g of w.groups) for (const s of g.sets) { total += 1; if (s.done) done += 1; }
  return { done, total };
}

/**
 * Finish a workout: run the logged sets through the engine (adjusting future weights),
 * and build the session record. Sets not marked done are treated as skipped.
 * Returns null if nothing was logged or the program has moved on since the workout began.
 */
export function completeWorkout(
  programs: Program[], lifts: Lift[], w: ActiveWorkout, id: string, nowIso: string,
): { program: Program; session: SessionRecord } | null {
  const program = programs.find((p) => p.id === w.programId);
  if (!program || program.nextDayIndex !== w.dayIndex) return null;
  if (countSets(w).done === 0) return null;

  const nameOf = (liftId: string) => lifts.find((l) => l.id === liftId)?.name ?? 'Deleted lift';
  const logged: LoggedGroup[] = w.groups.map((g) => ({
    slotId: g.plan.slotId,
    groupIndex: g.plan.groupIndex,
    sets: g.sets.filter((s) => s.done).map(({ load, reps, rir }) => ({ load, reps, rir })),
  }));

  const { program: updated, adjustments } = applySession(program, lifts, logged);

  const sessionGroups: SessionGroup[] = w.groups.map((g, i) => ({
    liftId: g.plan.liftId,
    liftName: nameOf(g.plan.liftId),
    label: g.plan.label,
    planned: g.plan,
    sets: logged[i].sets,
  }));

  const labelled: SessionAdjustment[] = adjustments.map((a) => {
    const g = w.groups.find((x) => x.plan.slotId === a.slotId && x.plan.groupIndex === a.groupIndex);
    return { ...a, liftName: g ? nameOf(g.plan.liftId) : '?', label: g?.plan.label ?? '' };
  });

  const liftIds = [...new Set(w.groups.map((g) => g.plan.liftId))];
  const pick = (src: Record<string, number>) =>
    Object.fromEntries(liftIds.filter((l) => src[l] !== undefined).map((l) => [l, src[l]]));

  return {
    program: updated,
    session: {
      id,
      programId: program.id,
      programName: program.name,
      goal: program.goal,
      date: nowIso,
      startedAt: w.startedAt,
      block: program.block,
      week: program.week,
      isDeload: program.isDeloadWeek,
      dayIndex: w.dayIndex,
      dayName: program.days[w.dayIndex]?.name ?? '',
      groups: sessionGroups,
      adjustments: labelled,
      e1rmBefore: pick(program.e1rm),
      e1rmAfter: pick(updated.e1rm),
    },
  };
}
