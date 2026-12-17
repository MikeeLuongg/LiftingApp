// Defaults for building a program.

/**
 * Default role when adding a lift to a day: the big barbell compounds default to "main"
 * (heavier main-lift sets); the first exercise of a day also defaults to main.
 */
export function suggestedRole(liftName: string, isFirstOfDay: boolean): 'main' | 'accessory' {
  const big = /\b(squat|bench|deadlift|overhead press)\b/i.test(liftName) && !/romanian|split|goblet|hack/i.test(liftName);
  return big || isFirstOfDay ? 'main' : 'accessory';
}
