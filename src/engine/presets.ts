// Starter exercise library. You enter your own max for each; you can also add custom lifts.
import type { Muscle, Region } from './types';

export interface LiftTemplate {
  name: string;
  region: Region;
  primary: Muscle[];
  secondary: Muscle[];
}

export const LIFT_LIBRARY: LiftTemplate[] = [
  { name: 'Back Squat', region: 'lower', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { name: 'Deadlift', region: 'lower', primary: ['hamstrings', 'glutes', 'back'], secondary: ['quads'] },
  { name: 'Romanian Deadlift', region: 'lower', primary: ['hamstrings', 'glutes'], secondary: ['back'] },
  { name: 'Leg Press', region: 'lower', primary: ['quads', 'glutes'], secondary: [] },
  { name: 'Leg Curl', region: 'lower', primary: ['hamstrings'], secondary: [] },
  { name: 'Leg Extension', region: 'lower', primary: ['quads'], secondary: [] },
  { name: 'Calf Raise', region: 'lower', primary: ['calves'], secondary: [] },
  { name: 'Bench Press', region: 'upper', primary: ['chest'], secondary: ['triceps', 'shoulders'] },
  { name: 'Incline Dumbbell Press', region: 'upper', primary: ['chest'], secondary: ['shoulders', 'triceps'] },
  { name: 'Overhead Press', region: 'upper', primary: ['shoulders'], secondary: ['triceps'] },
  { name: 'Barbell Row', region: 'upper', primary: ['back'], secondary: ['biceps'] },
  { name: 'Lat Pulldown', region: 'upper', primary: ['back'], secondary: ['biceps'] },
  { name: 'Lateral Raise', region: 'upper', primary: ['shoulders'], secondary: [] },
  { name: 'Biceps Curl', region: 'upper', primary: ['biceps'], secondary: [] },
  { name: 'Triceps Pushdown', region: 'upper', primary: ['triceps'], secondary: [] },
  { name: 'Cable Crunch', region: 'upper', primary: ['abs'], secondary: [] },
];
