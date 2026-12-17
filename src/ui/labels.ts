import type { Muscle } from '../engine/types';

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
