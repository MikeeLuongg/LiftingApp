import type { LoggedSet, Muscle } from '../engine/types';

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
export function formatSets(sets: LoggedSet[]): string {
  if (sets.length === 0) return 'Skipped';
  const sameLoad = sets.every((s) => s.load === sets[0].load);
  const rir = (r: number) => (r >= 4 ? '4+' : String(r));
  if (sameLoad) {
    return `${sets[0].load} lb × ${sets.map((s) => s.reps).join(', ')} · RIR ${sets.map((s) => rir(s.rir)).join(', ')}`;
  }
  return sets.map((s) => `${s.load}×${s.reps} @${rir(s.rir)}`).join(', ');
}
