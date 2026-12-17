// Core data types for the LiftLog program engine.
// The engine is plain TypeScript (no React Native imports) so it can be unit-tested in Node.
import type { Equipment, Loading, Pattern } from './library';

export type Goal = 'strength' | 'hypertrophy' | 'powerbuilding';

export type Muscle =
  | 'chest' | 'lats' | 'upperBack' | 'frontDelts' | 'sideDelts' | 'rearDelts' | 'biceps' | 'triceps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs';

export type Region = 'upper' | 'lower';

export interface Lift {
  id: string;
  name: string;
  /**
   * Current 1-rep max in lb (entered directly, or estimated from weight x reps).
   * 0 means "not known yet": the first workout calibrates it. Unused for bodyweight lifts.
   */
  oneRM: number;
  region: Region;
  /** The library exercise this lift came from (unset for custom lifts). */
  libraryId?: string;
  /** How it's loaded. Missing on older saves, meaning barbell. */
  loading?: Loading;
  /** Equipment it needs. Empty or missing means it can be done anywhere. */
  equipment?: Equipment[];
  /** Movement pattern, used to suggest swaps. */
  pattern?: Pattern;
  /** Bodyweight lifts only: added weight to start with (0 = bodyweight only). */
  startLoad?: number;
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
  /** Where the program is planned for (filters the exercise library, rounds weights). */
  locationId?: string;
  /** Muscles getting extra volume this block; the others get maintenance volume. */
  priorityMuscles?: Muscle[];
  /** The session length the program was built for, in minutes. */
  sessionMinutes?: number;
}

/** Weight steps and limits at a location. All in lb. */
export interface LocationLimits {
  /** Smallest jump on a barbell or plate-loaded machine (2 x the smallest plate). */
  plateStep: number;
  /** Heaviest dumbbell or kettlebell (per hand). */
  dumbbellMax: number;
  /** Gap between dumbbells. */
  dumbbellStep: number;
  /** Gap between plates on cable and machine weight stacks. */
  stackStep: number;
}

export interface Location {
  id: string;
  name: string;
  equipment: Equipment[];
  limits: LocationLimits;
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
  /** Part of a deload week: weights are only ever lowered during the workout. */
  deload?: boolean;
  /** Load 0 on a weighted lift: pick a weight in the first set (calibration). */
  calibrate?: boolean;
  /** Something about today's plan worth explaining, e.g. a lighter weight at this location. */
  note?: string;
  /** Weight was limited by today's equipment, so the regular weight is kept for next time. */
  keepLoad?: boolean;
  /** Set when this exercise was swapped for another today; liftId is then the swap's. */
  swappedFrom?: string;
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
  /** Count the sets toward the estimated max, but keep the planned weight (see PlannedGroup.keepLoad). */
  keepLoad?: boolean;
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
