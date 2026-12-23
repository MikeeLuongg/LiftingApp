// Research picks: exercises with evidence that they grow a muscle better than the alternatives.
// The auto-build prefers them when your location has the equipment; the library shows why.
//
// Based on training studies that measured muscle growth, not EMG "activation" alone: EMG during an
// exercise doesn't reliably predict which exercise grows a muscle more (Plotkin 2023 found more glute EMG
// in hip thrusts, yet similar glute growth to squats).
//   2 = a direct training study comparing it with an alternative
//   1 = follows the long-muscle-length principle: training a muscle where it's stretched tends to build
//       as much or more muscle (Pedrosa 2022; Wolf 2023 review)
import type { Muscle } from './types';

export interface Evidence {
  muscle: Muscle;
  strength: 1 | 2;
  why: string;
}

const OVERHEAD = 'Overhead triceps work grew the triceps more than the arms-down version, mostly the long head (Maeo 2023).';
const STANDING_CALF = 'Calf raises with straight knees grew the calves far more than seated ones (Kinoshita 2023).';
const LONG = (m: string) => `Loads the ${m} where they're stretched, which tends to build more muscle (Wolf 2023 review).`;

export const EVIDENCE: Record<string, Evidence[]> = {
  'overhead-cable-extension': [{ muscle: 'triceps', strength: 2, why: OVERHEAD }],
  'db-overhead-extension': [{ muscle: 'triceps', strength: 2, why: OVERHEAD }],
  'seated-leg-curl': [{ muscle: 'hamstrings', strength: 2, why: 'Seated leg curls grew the hamstrings more than lying ones, by training them at a longer length (Maeo 2021).' }],
  'calf-raise': [{ muscle: 'calves', strength: 2, why: STANDING_CALF }],
  'db-calf-raise': [{ muscle: 'calves', strength: 2, why: STANDING_CALF }],
  'leg-press-calf-raise': [{ muscle: 'calves', strength: 1, why: 'Straight knees keep the calves stretched like standing calf raises (Kinoshita 2023).' }],
  'incline-curl': [{ muscle: 'biceps', strength: 1, why: LONG('biceps') }],
  'cable-lateral-raise': [{ muscle: 'sideDelts', strength: 1, why: LONG('side delts') }],
  'romanian-deadlift': [{ muscle: 'hamstrings', strength: 1, why: LONG('hamstrings') }],
  'db-romanian-deadlift': [{ muscle: 'hamstrings', strength: 1, why: LONG('hamstrings') }],
  'db-pullover': [{ muscle: 'lats', strength: 1, why: LONG('lats') }],
};

/** How strongly the research favors this exercise for a muscle (0 = no particular evidence). */
export function evidenceFor(exerciseId: string | undefined, muscle: Muscle): number {
  return EVIDENCE[exerciseId ?? '']?.find((e) => e.muscle === muscle)?.strength ?? 0;
}

/** Why it's a research pick, for the library. */
export function evidenceNote(exerciseId: string | undefined): string | undefined {
  return EVIDENCE[exerciseId ?? '']?.[0]?.why;
}
