// Goal presets. Each number traces back to the research summarized in docs/PLAN.md:
// - Rep ranges: heavy loads build more max strength; hypertrophy is similar from
//   ~6-30 reps near failure (Schoenfeld et al. 2017).
// - RIR: hypertrophy benefits from sets closer to failure; strength gains are similar
//   across a wide RIR range (Robinson et al. 2024).
// - Rest: 3 min > 1 min for strength and size (Schoenfeld et al. 2016); for hypertrophy
//   little difference past ~90 s (Singer et al. 2024).
// - Weekly volume: graded dose-response with diminishing returns (Schoenfeld 2017;
//   Pelland et al. 2024 preprint). ~10-20 sets/muscle/week is used as the target band.
import type { Goal, Role, SetGroupSpec } from './types';

export interface GoalPreset {
  goal: Goal;
  title: string;
  summary: string;
  groups: Record<Role, SetGroupSpec[]>;
  /** Weekly direct-set band per muscle to check against, or null to only report counts. */
  weeklySetBand: [number, number] | null;
  /** Suggest training each main lift at least this many times a week. */
  mainLiftFrequency: number;
}

export const GOALS: Record<Goal, GoalPreset> = {
  strength: {
    goal: 'strength',
    title: 'Strength',
    summary: 'Heavier weights, 3-6 reps, stopping a few reps short of failure. Main lifts twice a week.',
    groups: {
      main: [{ label: 'Working', sets: 4, repMin: 3, repMax: 6, rirStart: 3, rirEnd: 1, restSec: 180 }],
      accessory: [{ label: 'Working', sets: 3, repMin: 8, repMax: 12, rirStart: 2, rirEnd: 1, restSec: 90 }],
    },
    weeklySetBand: null,
    mainLiftFrequency: 2,
  },
  hypertrophy: {
    goal: 'hypertrophy',
    title: 'Muscle growth',
    summary: 'Moderate weights, 6-12 reps on compounds and 10-20 on isolation, close to failure.',
    groups: {
      main: [{ label: 'Working', sets: 3, repMin: 6, repMax: 12, rirStart: 2, rirEnd: 1, restSec: 120 }],
      accessory: [{ label: 'Working', sets: 3, repMin: 10, repMax: 20, rirStart: 1, rirEnd: 0, restSec: 90 }],
    },
    weeklySetBand: [10, 20],
    mainLiftFrequency: 1,
  },
  powerbuilding: {
    goal: 'powerbuilding',
    title: 'Strength + size',
    summary: 'One heavy top set, then lighter back-off sets for volume. Accessories trained for growth.',
    groups: {
      main: [
        { label: 'Top set', sets: 1, repMin: 3, repMax: 6, rirStart: 2, rirEnd: 1, restSec: 180 },
        { label: 'Back-off', sets: 3, repMin: 6, repMax: 10, rirStart: 3, rirEnd: 2, restSec: 180 },
      ],
      accessory: [{ label: 'Working', sets: 3, repMin: 10, repMax: 20, rirStart: 1, rirEnd: 0, restSec: 90 }],
    },
    weeklySetBand: [10, 20],
    mainLiftFrequency: 1,
  },
};

/** Default training weeks per block before the planned deload (deload falls in 5-7 week window). */
export const DEFAULT_BLOCK_WEEKS = 5;

/** RIR used during deload weeks (stop ~4 reps short of failure). */
export const DELOAD_RIR = 4;
