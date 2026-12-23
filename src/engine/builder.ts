// Auto-build a program around your main lifts and priority muscles, within a session time limit.
// The result is a starting point: you can edit every day before creating the program.
import { evidenceFor } from './evidence';
import { GOALS } from './goals';
import { LIBRARY, type LibraryExercise } from './library';
import { hasEquipment, resolveLibraryLift } from './locations';
import { ALL_MUSCLES, MUSCLE_LABEL } from './muscles';
import type { DayPlan, Goal, Lift, Location, Muscle, Role, SetGroupSpec } from './types';

export const MAX_PRIORITY_MUSCLES = 3;

export type VolumeKind = 'priority' | 'normal' | 'maintenance';

/**
 * Weekly sets per muscle the builder aims for (direct sets count 1, helper sets 0.5).
 * - Priority: near the top of the usual 10-20 range for growth, more often than once a week.
 * - Maintenance: when you set priorities, the other muscles get a small dose. Size and strength can
 *   be kept for months on a fraction of the usual volume if the weights stay heavy
 *   (Bickel 2011; Spiering 2021), which leaves recovery for the priorities.
 */
const TARGETS: Record<Goal, Record<VolumeKind, number>> = {
  // Strength comes mostly from the main lifts, so accessories only top up the muscles.
  strength: { priority: 12, normal: 6, maintenance: 3 },
  hypertrophy: { priority: 18, normal: 12, maintenance: 4 },
  powerbuilding: { priority: 18, normal: 12, maintenance: 4 },
};

/** Sets for one muscle in one session stop paying off much past ~11 (Remmert 2025, preprint). */
export const MAX_SETS_PER_MUSCLE_PER_SESSION = 11;

/** Strength work benefits from practicing a lift more often, so strength goals train main lifts twice a week. */
const MAIN_FREQUENCY: Record<Goal, number> = { strength: 2, powerbuilding: 2, hypertrophy: 1 };

export function volumeKind(m: Muscle, priority: Muscle[]): VolumeKind {
  if (priority.length === 0) return 'normal';
  return priority.includes(m) ? 'priority' : 'maintenance';
}

export function weeklyTarget(goal: Goal, m: Muscle, priority: Muscle[]): number {
  return TARGETS[goal][volumeKind(m, priority)];
}

// ---- Time estimate ----

/** About 4 seconds a rep including the setup between reps. */
const SECONDS_PER_REP = 4;
/** Warm-up sets before a main lift. */
const MAIN_WARMUP_SEC = 6 * 60;
/** Setting up an accessory (moving stations, adjusting a machine). */
const ACCESSORY_SETUP_SEC = 90;

export function estimateSlotSeconds(groups: SetGroupSpec[], role: Role): number {
  let t = role === 'main' ? MAIN_WARMUP_SEC : ACCESSORY_SETUP_SEC;
  for (const g of groups) t += g.sets * (((g.repMin + g.repMax) / 2) * SECONDS_PER_REP + g.restSec);
  return t;
}

/** Rough length of a training-week session, in minutes. */
export function estimateDayMinutes(day: DayPlan): number {
  const sec = day.slots.reduce((a, s) => a + estimateSlotSeconds(s.groups.map((g) => g.spec), s.role), 0);
  return Math.round(sec / 60);
}

// ---- Splits ----

type DayKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs';

const UPPER: Muscle[] = ['chest', 'lats', 'upperBack', 'frontDelts', 'sideDelts', 'rearDelts', 'biceps', 'triceps'];
const LEGS: Muscle[] = ['quads', 'hamstrings', 'glutes', 'calves', 'abs'];
const DAY_MUSCLES: Record<DayKind, Muscle[]> = {
  full: ALL_MUSCLES,
  upper: UPPER,
  lower: LEGS,
  push: ['chest', 'frontDelts', 'sideDelts', 'triceps'],
  pull: ['lats', 'upperBack', 'rearDelts', 'biceps'],
  legs: LEGS,
};

const SPLITS: Record<number, { name: string; kind: DayKind }[]> = {
  1: [{ name: 'Full body', kind: 'full' }],
  2: [{ name: 'Full body A', kind: 'full' }, { name: 'Full body B', kind: 'full' }],
  3: [{ name: 'Full body A', kind: 'full' }, { name: 'Full body B', kind: 'full' }, { name: 'Full body C', kind: 'full' }],
  4: [{ name: 'Upper A', kind: 'upper' }, { name: 'Lower A', kind: 'lower' }, { name: 'Upper B', kind: 'upper' }, { name: 'Lower B', kind: 'lower' }],
  5: [{ name: 'Upper', kind: 'upper' }, { name: 'Lower', kind: 'lower' }, { name: 'Push', kind: 'push' }, { name: 'Pull', kind: 'pull' }, { name: 'Legs', kind: 'legs' }],
  6: [
    { name: 'Push A', kind: 'push' }, { name: 'Pull A', kind: 'pull' }, { name: 'Legs A', kind: 'legs' },
    { name: 'Push B', kind: 'push' }, { name: 'Pull B', kind: 'pull' }, { name: 'Legs B', kind: 'legs' },
  ],
};

export function splitName(days: number): string {
  if (days <= 3) return 'full body';
  if (days === 4) return 'upper / lower';
  if (days === 5) return 'upper / lower / push / pull / legs';
  return 'push / pull / legs, twice';
}

// ---- Builder ----

export interface BuildInput {
  goal: Goal;
  days: number;
  /** Session length limit in minutes. */
  minutes: number;
  /** Lifts to build around: trained first in their sessions, with the goal's main-lift sets. */
  mainLifts: Lift[];
  priority: Muscle[];
  location?: Location;
  /** Your lifts (used before making new ones from the library). */
  lifts: Lift[];
}

export interface BuildResult {
  days: { name: string; slots: { lift: Lift; role: Role }[] }[];
  /** Lifts made from the library for this program, not saved yet. */
  newLifts: Lift[];
  /** Plain-English notes about what couldn't fit. */
  notes: string[];
}

interface DayState {
  name: string;
  kind: DayKind;
  slots: { lift: Lift; role: Role; priority: boolean }[];
  seconds: number;
  sets: Partial<Record<Muscle, number>>;
  patterns: Set<string>;
}

export function buildProgram(input: BuildInput): BuildResult {
  const { goal, priority, location } = input;
  const preset = GOALS[goal];
  const budget = input.minutes * 60;
  const split = SPLITS[Math.min(Math.max(Math.round(input.days), 1), 6)];
  const days: DayState[] = split.map((d) => ({ ...d, slots: [], seconds: 0, sets: {}, patterns: new Set() }));
  const weekly: Partial<Record<Muscle, number>> = {};
  const known = [...input.lifts];
  const newLifts: Lift[] = [];
  const notes: string[] = [];

  const setCount = (role: Role) => preset.groups[role].reduce((a, g) => a + g.sets, 0);
  const slotSeconds = (role: Role) => estimateSlotSeconds(preset.groups[role], role);
  const target = (m: Muscle) => weeklyTarget(goal, m, priority);
  const have = (m: Muscle) => weekly[m] ?? 0;
  const fits = (lift: Pick<Lift, 'primary'>, d: DayState) => lift.primary.every((m) => DAY_MUSCLES[d.kind].includes(m));

  function add(d: DayState, lift: Lift, role: Role) {
    const n = setCount(role);
    d.slots.push({ lift, role, priority: lift.primary.some((m) => priority.includes(m)) });
    d.seconds += slotSeconds(role);
    for (const m of lift.primary) { weekly[m] = have(m) + n; d.sets[m] = (d.sets[m] ?? 0) + n; }
    for (const m of lift.secondary) { weekly[m] = have(m) + n / 2; d.sets[m] = (d.sets[m] ?? 0) + n / 2; }
    if (lift.pattern) d.patterns.add(lift.pattern);
  }

  // 1. Main lifts, spread across the week (twice for strength goals when there are enough days).
  const distance = (a: number, b: number) => Math.min(Math.abs(a - b), days.length - Math.abs(a - b));
  const mainsOn = (d: DayState) => d.slots.filter((s) => s.role === 'main').length;
  for (const lift of input.mainLifts) {
    let eligible = days.map((_, i) => i).filter((i) => fits(lift, days[i]));
    if (eligible.length === 0) eligible = days.map((_, i) => i).filter((i) => lift.primary.some((m) => DAY_MUSCLES[days[i].kind].includes(m)));
    if (eligible.length === 0) eligible = days.map((_, i) => i);
    const times = Math.min(MAIN_FREQUENCY[goal], eligible.length);
    const chosen: number[] = [];
    for (let k = 0; k < times; k++) {
      const pick = eligible
        .filter((i) => !chosen.includes(i))
        .sort((a, b) => {
          const spread = (i: number) => (chosen.length ? -distance(i, chosen[0]) : 0);
          return mainsOn(days[a]) - mainsOn(days[b]) || spread(a) - spread(b) || days[a].seconds - days[b].seconds || a - b;
        })[0];
      if (pick === undefined) break;
      chosen.push(pick);
      add(days[pick], lift, 'main');
    }
  }
  for (const d of days) {
    if (d.seconds > budget) {
      notes.push(`${d.name}: the main lifts alone take about ${Math.round(d.seconds / 60)} minutes, more than your ${input.minutes}-minute limit.`);
    }
  }

  // 2. Accessories: priority muscles first, then whatever is furthest below its target.
  const mainIds = new Set(input.mainLifts.map((l) => l.libraryId).filter(Boolean));
  const usedIds = new Set<string>();
  const patternUses: Record<string, number> = {};
  const candidates = LIBRARY.filter((e) => !mainIds.has(e.id) && hasEquipment(e, location));
  const accSets = setCount('accessory');
  const accSeconds = slotSeconds('accessory');
  const owned = new Set(input.lifts.map((l) => l.libraryId).filter(Boolean));

  function score(e: LibraryExercise, m: Muscle): number {
    let s = owned.has(e.id) ? 2 : 0;
    // Research picks first (see engine/evidence): a direct study counts more than a principle.
    s += 1.5 * evidenceFor(e.id, m);
    // Prefer exercises that also help other muscles still below target.
    for (const p of e.primary) {
      if (p === m) continue;
      const gap = target(p) - have(p);
      s += gap >= accSets ? 2 : gap > 0 ? 1 : -1;
    }
    for (const p of e.secondary) s += target(p) - have(p) > 0 ? 0.5 : -0.5;
    // Some variety across the week: different exercises and movement patterns.
    if (usedIds.has(e.id)) s -= 1;
    s -= patternUses[e.pattern] ?? 0;
    return s;
  }

  /** The best day for an exercise, or null if no day has room. */
  function dayFor(e: LibraryExercise, m: Muscle): DayState | null {
    const isPriority = priority.includes(m);
    const ok = days.filter((d) => {
      if (d.seconds + accSeconds > budget) return false;
      if ((d.sets[m] ?? 0) + accSets > MAX_SETS_PER_MUSCLE_PER_SESSION) return false;
      if (d.slots.some((s) => s.lift.libraryId === e.id)) return false;
      // One exercise per movement pattern a day, except extra work for a priority muscle.
      if (d.patterns.has(e.pattern) && !isPriority) return false;
      // Priority muscles can be trained on any day (e.g. lateral raises after legs).
      return fits(e, d) || isPriority;
    });
    ok.sort((a, b) =>
      Number(!fits(e, a)) - Number(!fits(e, b))
      || Number((a.sets[m] ?? 0) > 0) - Number((b.sets[m] ?? 0) > 0) // spread a muscle over more days
      || a.seconds - b.seconds);
    return ok[0] ?? null;
  }

  const blocked = new Set<Muscle>();
  const order = (): Muscle[] => [
    ...priority,
    ...ALL_MUSCLES.filter((m) => !priority.includes(m)).sort((a, b) => (target(b) - have(b)) - (target(a) - have(a))),
  ];
  for (let guard = 0; guard < 60; guard++) {
    const m = order().find((x) => !blocked.has(x) && target(x) - have(x) >= accSets / 2);
    if (!m) break;
    let best: { e: LibraryExercise; d: DayState; s: number } | null = null;
    for (const e of candidates) {
      if (!e.primary.includes(m)) continue;
      const d = dayFor(e, m);
      if (!d) continue;
      const s = score(e, m);
      if (!best || s > best.s) best = { e, d, s };
    }
    if (!best) { blocked.add(m); continue; }
    const { lift, isNew } = resolveLibraryLift([...known, ...newLifts], best.e);
    if (isNew) newLifts.push(lift);
    usedIds.add(best.e.id);
    patternUses[best.e.pattern] = (patternUses[best.e.pattern] ?? 0) + 1;
    add(best.d, lift, 'accessory');
  }

  // 3. A day with nothing on it gets one exercise for its least-trained muscle.
  for (const d of days) {
    if (d.slots.length > 0) continue;
    const muscles = [...DAY_MUSCLES[d.kind]].sort((a, b) => (target(b) - have(b)) - (target(a) - have(a)));
    for (const m of muscles) {
      const e = candidates.find((x) => x.primary.includes(m) && fits(x, d));
      if (!e) continue;
      const { lift, isNew } = resolveLibraryLift([...known, ...newLifts], e);
      if (isNew) newLifts.push(lift);
      add(d, lift, 'accessory');
      break;
    }
  }

  const short = order().filter((m) => volumeKind(m, priority) !== 'maintenance' && have(m) < target(m) - accSets / 2);
  if (short.length > 0) {
    notes.push(`Not all the sets fit for ${short.map((m) => `${MUSCLE_LABEL[m]} (${have(m)} of ${target(m)} a week)`).join(', ')}. Add a day, allow longer sessions, or add equipment to this location.`);
  }

  // Order each day: main lifts first (strength gains are biggest for what you do first; Nunes 2021),
  // then priority muscles while you're fresh, then the rest.
  return {
    days: days.map((d) => ({
      name: d.name,
      slots: [
        ...d.slots.filter((s) => s.role === 'main'),
        ...d.slots.filter((s) => s.role !== 'main' && s.priority),
        ...d.slots.filter((s) => s.role !== 'main' && !s.priority),
      ].map(({ lift, role }) => ({ lift, role })),
    })),
    newLifts,
    notes,
  };
}
