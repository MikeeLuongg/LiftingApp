// Exercise library: every exercise the app knows, with the equipment it needs.
// "pattern" groups exercises that can stand in for each other (used for swaps).
import type { Muscle, Region } from './types';

export type Equipment =
  | 'barbell' | 'squatRack' | 'flatBench' | 'adjustableBench' | 'dumbbells' | 'kettlebells'
  | 'ezBar' | 'trapBar' | 'smith' | 'cable' | 'latPulldown' | 'legPress' | 'hackSquat'
  | 'legCurl' | 'legExtension' | 'calfMachine' | 'chestPress' | 'shoulderPress' | 'pecDeck'
  | 'hipAbduction' | 'backExtension' | 'pullUpBar' | 'dipStation';

/** How an exercise is loaded, which decides how its weights round at a location. */
export type Loading = 'barbell' | 'plates' | 'dumbbell' | 'stack' | 'kettlebell' | 'bodyweight';

export type Pattern =
  | 'squat' | 'lunge' | 'hinge' | 'hipThrust' | 'kneeFlexion' | 'kneeExtension' | 'calf'
  | 'horizontalPush' | 'chestFly' | 'verticalPush' | 'dip' | 'lateralRaise' | 'rearDelt'
  | 'horizontalPull' | 'verticalPull' | 'latIsolation' | 'shrug' | 'elbowFlexion'
  | 'elbowExtension' | 'core' | 'hipAbduction';

export interface LibraryExercise {
  id: string;
  name: string;
  pattern: Pattern;
  region: Region;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: Equipment[];
  loading: Loading;
}

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell & plates', squatRack: 'Squat / power rack', flatBench: 'Flat bench',
  adjustableBench: 'Adjustable bench', dumbbells: 'Dumbbells', kettlebells: 'Kettlebells',
  ezBar: 'EZ curl bar', trapBar: 'Trap bar', smith: 'Smith machine', cable: 'Cable machine',
  latPulldown: 'Lat pulldown', legPress: 'Leg press', hackSquat: 'Hack squat',
  legCurl: 'Leg curl machine', legExtension: 'Leg extension machine', calfMachine: 'Calf raise machine',
  chestPress: 'Chest press machine', shoulderPress: 'Shoulder press machine', pecDeck: 'Pec deck',
  hipAbduction: 'Hip abduction machine', backExtension: 'Back extension bench',
  pullUpBar: 'Pull-up bar', dipStation: 'Dip station',
};

export const EQUIPMENT_GROUPS: { title: string; items: Equipment[] }[] = [
  { title: 'Free weights', items: ['barbell', 'ezBar', 'trapBar', 'dumbbells', 'kettlebells'] },
  { title: 'Racks & benches', items: ['squatRack', 'flatBench', 'adjustableBench', 'backExtension', 'pullUpBar', 'dipStation'] },
  { title: 'Cables', items: ['cable', 'latPulldown'] },
  { title: 'Machines', items: ['smith', 'legPress', 'hackSquat', 'legCurl', 'legExtension', 'calfMachine', 'chestPress', 'shoulderPress', 'pecDeck', 'hipAbduction'] },
];

export const LOADING_LABEL: Record<Loading, string> = {
  barbell: 'Barbell', plates: 'Plate-loaded machine', dumbbell: 'Dumbbell (per hand)',
  stack: 'Cable / machine stack', kettlebell: 'Kettlebell', bodyweight: 'Bodyweight (+ added weight)',
};

type Row = [id: string, name: string, pattern: Pattern, region: Region, primary: Muscle[], secondary: Muscle[], equipment: Equipment[], loading: Loading];

const L = 'lower' as const;
const U = 'upper' as const;

const ROWS: Row[] = [
  // Squat & lunge
  ['back-squat', 'Back Squat', 'squat', L, ['quads', 'glutes'], ['hamstrings'], ['barbell', 'squatRack'], 'barbell'],
  ['front-squat', 'Front Squat', 'squat', L, ['quads'], ['glutes'], ['barbell', 'squatRack'], 'barbell'],
  ['smith-squat', 'Smith Machine Squat', 'squat', L, ['quads', 'glutes'], [], ['smith'], 'plates'],
  ['hack-squat', 'Hack Squat', 'squat', L, ['quads'], ['glutes'], ['hackSquat'], 'plates'],
  ['leg-press', 'Leg Press', 'squat', L, ['quads', 'glutes'], [], ['legPress'], 'plates'],
  ['goblet-squat', 'Goblet Squat', 'squat', L, ['quads', 'glutes'], [], ['dumbbells'], 'dumbbell'],
  ['kb-goblet-squat', 'Kettlebell Goblet Squat', 'squat', L, ['quads', 'glutes'], [], ['kettlebells'], 'kettlebell'],
  ['bulgarian-split-squat', 'Bulgarian Split Squat', 'lunge', L, ['quads', 'glutes'], ['hamstrings'], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['walking-lunge', 'Dumbbell Walking Lunge', 'lunge', L, ['quads', 'glutes'], ['hamstrings'], ['dumbbells'], 'dumbbell'],
  ['reverse-lunge', 'Barbell Reverse Lunge', 'lunge', L, ['quads', 'glutes'], ['hamstrings'], ['barbell', 'squatRack'], 'barbell'],
  ['step-up', 'Dumbbell Step-Up', 'lunge', L, ['quads', 'glutes'], [], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['bodyweight-split-squat', 'Bodyweight Split Squat', 'lunge', L, ['quads', 'glutes'], [], [], 'bodyweight'],
  // Hinge & hips
  ['deadlift', 'Deadlift', 'hinge', L, ['hamstrings', 'glutes', 'back'], ['quads'], ['barbell'], 'barbell'],
  ['sumo-deadlift', 'Sumo Deadlift', 'hinge', L, ['glutes', 'quads', 'hamstrings'], ['back'], ['barbell'], 'barbell'],
  ['trap-bar-deadlift', 'Trap Bar Deadlift', 'hinge', L, ['quads', 'glutes', 'hamstrings'], ['back'], ['trapBar'], 'barbell'],
  ['romanian-deadlift', 'Romanian Deadlift', 'hinge', L, ['hamstrings', 'glutes'], ['back'], ['barbell'], 'barbell'],
  ['db-romanian-deadlift', 'Dumbbell Romanian Deadlift', 'hinge', L, ['hamstrings', 'glutes'], ['back'], ['dumbbells'], 'dumbbell'],
  ['good-morning', 'Good Morning', 'hinge', L, ['hamstrings', 'glutes'], ['back'], ['barbell', 'squatRack'], 'barbell'],
  ['kb-swing', 'Kettlebell Swing', 'hinge', L, ['glutes', 'hamstrings'], ['back'], ['kettlebells'], 'kettlebell'],
  ['back-extension', 'Back Extension', 'hinge', L, ['glutes', 'hamstrings'], ['back'], ['backExtension'], 'bodyweight'],
  ['cable-pull-through', 'Cable Pull-Through', 'hinge', L, ['glutes', 'hamstrings'], [], ['cable'], 'stack'],
  ['hip-thrust', 'Barbell Hip Thrust', 'hipThrust', L, ['glutes'], ['hamstrings'], ['barbell', 'flatBench'], 'barbell'],
  ['db-hip-thrust', 'Dumbbell Hip Thrust', 'hipThrust', L, ['glutes'], ['hamstrings'], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['glute-bridge', 'Glute Bridge', 'hipThrust', L, ['glutes'], ['hamstrings'], [], 'bodyweight'],
  ['hip-abduction', 'Hip Abduction Machine', 'hipAbduction', L, ['glutes'], [], ['hipAbduction'], 'stack'],
  ['cable-hip-abduction', 'Cable Hip Abduction', 'hipAbduction', L, ['glutes'], [], ['cable'], 'stack'],
  ['side-lying-hip-abduction', 'Side-Lying Hip Abduction', 'hipAbduction', L, ['glutes'], [], [], 'bodyweight'],
  // Knee flexion / extension / calves
  ['leg-curl', 'Leg Curl', 'kneeFlexion', L, ['hamstrings'], [], ['legCurl'], 'stack'],
  ['seated-leg-curl', 'Seated Leg Curl', 'kneeFlexion', L, ['hamstrings'], [], ['legCurl'], 'stack'],
  ['leg-extension', 'Leg Extension', 'kneeExtension', L, ['quads'], [], ['legExtension'], 'stack'],
  ['reverse-nordic', 'Reverse Nordic', 'kneeExtension', L, ['quads'], [], [], 'bodyweight'],
  ['calf-raise', 'Calf Raise', 'calf', L, ['calves'], [], ['calfMachine'], 'stack'],
  ['seated-calf-raise', 'Seated Calf Raise', 'calf', L, ['calves'], [], ['calfMachine'], 'stack'],
  ['leg-press-calf-raise', 'Leg Press Calf Raise', 'calf', L, ['calves'], [], ['legPress'], 'plates'],
  ['db-calf-raise', 'Dumbbell Calf Raise', 'calf', L, ['calves'], [], ['dumbbells'], 'dumbbell'],
  // Chest
  ['bench-press', 'Bench Press', 'horizontalPush', U, ['chest'], ['triceps', 'shoulders'], ['barbell', 'flatBench', 'squatRack'], 'barbell'],
  ['close-grip-bench', 'Close-Grip Bench Press', 'horizontalPush', U, ['triceps', 'chest'], ['shoulders'], ['barbell', 'flatBench', 'squatRack'], 'barbell'],
  ['incline-bench', 'Incline Bench Press', 'horizontalPush', U, ['chest'], ['shoulders', 'triceps'], ['barbell', 'adjustableBench', 'squatRack'], 'barbell'],
  ['db-bench', 'Dumbbell Bench Press', 'horizontalPush', U, ['chest'], ['triceps', 'shoulders'], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['incline-db-press', 'Incline Dumbbell Press', 'horizontalPush', U, ['chest'], ['shoulders', 'triceps'], ['dumbbells', 'adjustableBench'], 'dumbbell'],
  ['machine-chest-press', 'Machine Chest Press', 'horizontalPush', U, ['chest'], ['triceps', 'shoulders'], ['chestPress'], 'stack'],
  ['smith-bench', 'Smith Machine Bench Press', 'horizontalPush', U, ['chest'], ['triceps', 'shoulders'], ['smith', 'flatBench'], 'plates'],
  ['push-up', 'Push-Up', 'horizontalPush', U, ['chest'], ['triceps', 'shoulders'], [], 'bodyweight'],
  ['dip', 'Dip', 'dip', U, ['triceps', 'chest'], ['shoulders'], ['dipStation'], 'bodyweight'],
  ['bench-dip', 'Bench Dip', 'dip', U, ['triceps'], ['chest', 'shoulders'], ['flatBench'], 'bodyweight'],
  ['cable-fly', 'Cable Fly', 'chestFly', U, ['chest'], [], ['cable'], 'stack'],
  ['db-fly', 'Dumbbell Fly', 'chestFly', U, ['chest'], [], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['pec-deck', 'Pec Deck', 'chestFly', U, ['chest'], [], ['pecDeck'], 'stack'],
  // Shoulders
  ['overhead-press', 'Overhead Press', 'verticalPush', U, ['shoulders'], ['triceps'], ['barbell', 'squatRack'], 'barbell'],
  ['db-shoulder-press', 'Seated Dumbbell Shoulder Press', 'verticalPush', U, ['shoulders'], ['triceps'], ['dumbbells', 'adjustableBench'], 'dumbbell'],
  ['machine-shoulder-press', 'Machine Shoulder Press', 'verticalPush', U, ['shoulders'], ['triceps'], ['shoulderPress'], 'stack'],
  ['pike-push-up', 'Pike Push-Up', 'verticalPush', U, ['shoulders'], ['triceps'], [], 'bodyweight'],
  ['lateral-raise', 'Lateral Raise', 'lateralRaise', U, ['shoulders'], [], ['dumbbells'], 'dumbbell'],
  ['cable-lateral-raise', 'Cable Lateral Raise', 'lateralRaise', U, ['shoulders'], [], ['cable'], 'stack'],
  ['face-pull', 'Face Pull', 'rearDelt', U, ['shoulders'], ['back'], ['cable'], 'stack'],
  ['reverse-fly', 'Dumbbell Reverse Fly', 'rearDelt', U, ['shoulders'], ['back'], ['dumbbells'], 'dumbbell'],
  ['reverse-pec-deck', 'Reverse Pec Deck', 'rearDelt', U, ['shoulders'], ['back'], ['pecDeck'], 'stack'],
  // Back
  ['barbell-row', 'Barbell Row', 'horizontalPull', U, ['back'], ['biceps'], ['barbell'], 'barbell'],
  ['db-row', 'One-Arm Dumbbell Row', 'horizontalPull', U, ['back'], ['biceps'], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['chest-supported-row', 'Chest-Supported Dumbbell Row', 'horizontalPull', U, ['back'], ['biceps'], ['dumbbells', 'adjustableBench'], 'dumbbell'],
  ['cable-row', 'Seated Cable Row', 'horizontalPull', U, ['back'], ['biceps'], ['cable'], 'stack'],
  ['inverted-row', 'Inverted Row', 'horizontalPull', U, ['back'], ['biceps'], ['barbell', 'squatRack'], 'bodyweight'],
  ['lat-pulldown', 'Lat Pulldown', 'verticalPull', U, ['back'], ['biceps'], ['latPulldown'], 'stack'],
  ['pull-up', 'Pull-Up', 'verticalPull', U, ['back'], ['biceps'], ['pullUpBar'], 'bodyweight'],
  ['chin-up', 'Chin-Up', 'verticalPull', U, ['back', 'biceps'], [], ['pullUpBar'], 'bodyweight'],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown', 'latIsolation', U, ['back'], [], ['cable'], 'stack'],
  ['db-pullover', 'Dumbbell Pullover', 'latIsolation', U, ['back'], ['chest'], ['dumbbells', 'flatBench'], 'dumbbell'],
  ['db-shrug', 'Dumbbell Shrug', 'shrug', U, ['back'], [], ['dumbbells'], 'dumbbell'],
  ['barbell-shrug', 'Barbell Shrug', 'shrug', U, ['back'], [], ['barbell'], 'barbell'],
  // Arms
  ['biceps-curl', 'Biceps Curl', 'elbowFlexion', U, ['biceps'], [], ['dumbbells'], 'dumbbell'],
  ['barbell-curl', 'Barbell Curl', 'elbowFlexion', U, ['biceps'], [], ['barbell'], 'barbell'],
  ['ez-curl', 'EZ-Bar Curl', 'elbowFlexion', U, ['biceps'], [], ['ezBar'], 'barbell'],
  ['hammer-curl', 'Hammer Curl', 'elbowFlexion', U, ['biceps'], [], ['dumbbells'], 'dumbbell'],
  ['incline-curl', 'Incline Dumbbell Curl', 'elbowFlexion', U, ['biceps'], [], ['dumbbells', 'adjustableBench'], 'dumbbell'],
  ['cable-curl', 'Cable Curl', 'elbowFlexion', U, ['biceps'], [], ['cable'], 'stack'],
  ['triceps-pushdown', 'Triceps Pushdown', 'elbowExtension', U, ['triceps'], [], ['cable'], 'stack'],
  ['overhead-cable-extension', 'Overhead Cable Triceps Extension', 'elbowExtension', U, ['triceps'], [], ['cable'], 'stack'],
  ['skull-crusher', 'EZ-Bar Skull Crusher', 'elbowExtension', U, ['triceps'], [], ['ezBar', 'flatBench'], 'barbell'],
  ['db-overhead-extension', 'Dumbbell Overhead Triceps Extension', 'elbowExtension', U, ['triceps'], [], ['dumbbells'], 'dumbbell'],
  // Core
  ['cable-crunch', 'Cable Crunch', 'core', U, ['abs'], [], ['cable'], 'stack'],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'core', U, ['abs'], [], ['pullUpBar'], 'bodyweight'],
  ['decline-crunch', 'Crunch', 'core', U, ['abs'], [], [], 'bodyweight'],
];

export const LIBRARY: LibraryExercise[] = ROWS.map(([id, name, pattern, region, primary, secondary, equipment, loading]) => ({
  id, name, pattern, region, primary, secondary, equipment, loading,
}));

export const LIBRARY_BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));

export function findLibraryByName(name: string): LibraryExercise | undefined {
  const n = name.trim().toLowerCase();
  return LIBRARY.find((e) => e.name.toLowerCase() === n);
}
