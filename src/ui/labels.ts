import { EQUIPMENT_LABEL, type Equipment } from '../engine/library';
import { isBodyweight, liftLoading } from '../engine/locations';
import type { Lift, LoggedSet, Muscle } from '../engine/types';

export const MUSCLES: Muscle[] = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs',
];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs',
};

export function formatRest(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function weekLabel(p: { block: number; week: number; isDeloadWeek: boolean; blockWeeks: number }): string {
  return p.isDeloadWeek ? `Block ${p.block} · deload week` : `Block ${p.block} · week ${p.week} of ${p.blockWeeks}`;
}

/** "255 lb × 6, 6, 5, 5 · RIR 3, 3, 2, 2" */
export function formatSets(sets: LoggedSet[], lift?: Pick<Lift, 'loading'>): string {
  if (sets.length === 0) return 'Skipped';
  const sameLoad = sets.every((s) => s.load === sets[0].load);
  const rir = (r: number) => (r >= 4 ? '4+' : String(r));
  if (sameLoad) {
    return `${formatLoad(sets[0].load, lift)} × ${sets.map((s) => s.reps).join(', ')} · RIR ${sets.map((s) => rir(s.rir)).join(', ')}`;
  }
  return sets.map((s) => `${s.load}×${s.reps} @${rir(s.rir)}`).join(', ');
}

/** "225 lb", "40 lb each" (dumbbells), "BW + 25 lb" or "bodyweight". */
export function formatLoad(load: number, lift?: Pick<Lift, 'loading'>): string {
  const loading = liftLoading(lift);
  if (loading === 'bodyweight') return load > 0 ? `BW + ${load} lb` : 'bodyweight';
  if (loading === 'dumbbell' || loading === 'kettlebell') return `${load} lb each`;
  return `${load} lb`;
}

/** What the Maxes list shows for a lift. */
export function maxLabel(lift: Lift): string {
  if (isBodyweight(lift)) return (lift.startLoad ?? 0) > 0 ? `BW + ${lift.startLoad}` : 'Bodyweight';
  return lift.oneRM > 0 ? `${lift.oneRM} lb` : 'Not set';
}

export function equipmentSummary(items: Equipment[] | undefined): string {
  return items && items.length > 0 ? items.map((e) => EQUIPMENT_LABEL[e]).join(', ') : 'No equipment';
}
