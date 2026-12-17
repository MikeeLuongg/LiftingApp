// Load math. All weights in lb.

/** Round to the nearest 5 lb (smallest common plate jump: 2 x 2.5 lb). */
export function round5(lb: number): number {
  return Math.max(0, Math.round(lb / 5) * 5);
}

/**
 * Epley-style estimate of 1RM from a set, counting reps in reserve as reps
 * you could have done:  e1RM = load x (1 + (reps + RIR) / 30).
 * Reps+RIR is capped at 15 because rep-max equations get unreliable above that.
 */
export function estimate1RM(load: number, reps: number, rir: number): number {
  const effective = Math.min(Math.max(reps + rir, 1), 15);
  if (effective === 1) return load;
  return load * (1 + effective / 30);
}

/** Inverse of estimate1RM: the load for `reps` reps leaving `rir` in reserve. */
export function loadFor(oneRM: number, reps: number, rir: number): number {
  const effective = Math.min(Math.max(reps + rir, 1), 15);
  if (effective === 1) return oneRM;
  return oneRM / (1 + effective / 30);
}

/** Estimate a 1RM from "weight x reps" when someone doesn't know their true max. */
export function oneRMFromRepMax(load: number, reps: number): number {
  return estimate1RM(load, reps, 0);
}

/**
 * Target RIR for a given week of a block: moves linearly from rirStart in week 1
 * to rirEnd in the last training week (e.g. 3 -> 2 -> 1).
 */
export function rirForWeek(rirStart: number, rirEnd: number, week: number, blockWeeks: number): number {
  if (blockWeeks <= 1) return rirEnd;
  const t = Math.min(Math.max((week - 1) / (blockWeeks - 1), 0), 1);
  return Math.round(rirStart + (rirEnd - rirStart) * t);
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(Math.max(x, lo), hi);
}
