// Input checks for the Maxes screen, so typos don't turn into dangerous programmed weights.

export const MAX_ONE_RM = 1500;

/** Returns an error message, or null if the input is usable. */
export function validateLift(name: string, oneRM: number, primaryCount: number, maxOptional = false): string | null {
  if (!name.trim()) return 'Give the lift a name.';
  if (!(maxOptional && oneRM === 0) && (!Number.isFinite(oneRM) || oneRM <= 0)) return 'Enter a max greater than 0 lb.';
  if (oneRM > MAX_ONE_RM) return `${oneRM} lb looks like a typo. Maxes above ${MAX_ONE_RM} lb aren't accepted.`;
  if (primaryCount === 0) return 'Pick at least one main muscle, so weekly volume can be counted.';
  return null;
}

/** Rep-max estimates are only reliable up to ~15 reps (matches the engine's cap). */
export function validateRepSet(load: number, reps: number): string | null {
  if (!Number.isFinite(load) || load <= 0) return 'Enter the weight you lifted.';
  if (!Number.isInteger(reps) || reps < 1) return 'Enter how many reps you did.';
  if (reps > 15) return 'Use a set of 15 reps or fewer. Estimates get unreliable above that.';
  return null;
}

/** A change of more than 25% to an existing max is worth a second look. */
export function isSuspiciousChange(oldMax: number, newMax: number): boolean {
  if (oldMax <= 0) return false;
  return Math.abs(newMax - oldMax) / oldMax > 0.25;
}
