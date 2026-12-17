// Core data types for the LiftLog program engine.
// The engine is plain TypeScript (no React Native imports) so it can be unit-tested in Node.

export type Goal = 'strength' | 'hypertrophy' | 'powerbuilding';

export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs';

export type Region = 'upper' | 'lower';

export interface Lift {
  id: string;
  name: string;
  /** Current 1-rep max in lb (entered directly, or estimated from weight x reps). */
  oneRM: number;
  region: Region;
  /** Muscles trained directly: each set counts as 1 set for these. */
  primary: Muscle[];
  /** Muscles trained indirectly: each set counts as 0.5 sets for these. */
  secondary: Muscle[];
}

export type Role = 'main' | 'accessory';

/** One block of sets with the same prescription, e.g. "3 x 6-10 @ RIR 2". */
export interface SetGroupSpec {
  label: string;          // 'Working', 'Top set', 'Back-off'
  sets: number;
  repMin: number;
  repMax: number;
  /** Target reps-in-reserve in the first and last training week of a block. */
  rirStart: number;
  rirEnd: number;
  restSec: number;
}

/** Progression state for one set group of one exercise slot. */
export interface SetGroupState {
  spec: SetGroupSpec;
  /** Working weight in lb. */
  load: number;
  /** Rep target for next session (inside [repMin, repMax]). */
  targetReps: number;
}

export interface ExerciseSlot {
  id: string;
  liftId: string;
  role: Role;
  groups: SetGroupState[];
}

export interface DayPlan {
  name: string;
  slots: ExerciseSlot[];
}

export interface Program {
  id: string;
  name: string;
  goal: Goal;
  createdAt: string;
  days: DayPlan[];
  /** Training weeks per block before a planned deload week. */
  blockWeeks: number;
  block: number;          // 1-based
  week: number;           // 1-based within block
  isDeloadWeek: boolean;
  nextDayIndex: number;
  /** Smoothed estimated 1RM per lift id, updated from logged sets. */
  e1rm: Record<string, number>;
  /** Consecutive sessions where most set groups went badly (fatigue signal). */
  badSessionStreak: number;
  deloadSuggested: boolean;
}

/** What the app tells you to do for one set group today. */
export interface PlannedGroup {
  slotId: string;
  liftId: string;
  groupIndex: number;
  label: string;
  sets: number;
  load: number;
  reps: number;
  repMin: number;
  repMax: number;
  rir: number;
  restSec: number;
}

export interface LoggedSet {
  reps: number;
  /** Reps in reserve you reported (0 = failure). */
  rir: number;
  load: number;
}

export interface LoggedGroup {
  slotId: string;
  groupIndex: number;
  sets: LoggedSet[];
}

export type Outcome = 'increase' | 'hold' | 'decrease';

export interface Adjustment {
  slotId: string;
  groupIndex: number;
  outcome: Outcome;
  oldLoad: number;
  newLoad: number;
  newTargetReps: number;
  /** Plain-English explanation shown in the app ("why this weight?"). */
  reason: string;
}
