// Numbers for the History and Progress screens, computed from saved sessions.
// Pure functions only, so they can be unit-tested in Node.
import { estimate1RM } from '../engine/math';
import type { Lift, Muscle, Outcome } from '../engine/types';
import type { SessionRecord } from './workout';

export interface Point { date: string; value: number }

/**
 * Estimated max over time for one lift: the app's smoothed estimate after each session.
 * Deload sessions are left out (their easy sets don't change the estimate).
 */
export function estimatedMaxHistory(sessions: SessionRecord[], liftId: string): { start: number | null; points: Point[] } {
  const relevant = sessions.filter((s) => !s.isDeload && s.e1rmAfter[liftId] !== undefined);
  const start = relevant.length > 0 ? (relevant[0].e1rmBefore[liftId] ?? null) : null;
  return { start, points: relevant.map((s) => ({ date: s.date, value: s.e1rmAfter[liftId] })) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sets actually done per muscle in the 7 days up to `now`: main muscles 1, helpers 0.5. */
export function setsLast7Days(sessions: SessionRecord[], lifts: Lift[], now: Date): Partial<Record<Muscle, number>> {
  const byId = new Map(lifts.map((l) => [l.id, l]));
  const since = now.getTime() - 7 * DAY_MS;
  const totals: Partial<Record<Muscle, number>> = {};
  for (const s of sessions) {
    const t = new Date(s.date).getTime();
    if (t <= since || t > now.getTime()) continue;
    for (const g of s.groups) {
      const lift = byId.get(g.liftId);
      if (!lift || g.sets.length === 0) continue;
      for (const m of lift.primary) totals[m] = (totals[m] ?? 0) + g.sets.length;
      for (const m of lift.secondary) totals[m] = (totals[m] ?? 0) + g.sets.length * 0.5;
    }
  }
  return totals;
}

export interface LiftRecords {
  liftId: string;
  liftName: string;
  heaviest: { load: number; reps: number; date: string } | null;
  bestEstimate: { value: number; load: number; reps: number; rir: number; date: string } | null;
  sessions: number;
}

/** Personal records per lift: heaviest set and best single-set estimated max. */
export function personalRecords(sessions: SessionRecord[], bodyweightIds: ReadonlySet<string> = new Set()): LiftRecords[] {
  const out = new Map<string, LiftRecords>();
  for (const s of sessions) {
    const seen = new Set<string>();
    for (const g of s.groups) {
      let r = out.get(g.liftId);
      if (!r) { r = { liftId: g.liftId, liftName: g.liftName, heaviest: null, bestEstimate: null, sessions: 0 }; out.set(g.liftId, r); }
      if (g.sets.length > 0 && !seen.has(g.liftId)) { r.sessions += 1; seen.add(g.liftId); }
      for (const set of g.sets) {
        const bw = bodyweightIds.has(g.liftId);
        if (set.reps <= 0 || (set.load <= 0 && !bw)) continue;
        if (!r.heaviest || set.load > r.heaviest.load || (set.load === r.heaviest.load && set.reps > r.heaviest.reps)) {
          r.heaviest = { load: set.load, reps: set.reps, date: s.date };
        }
        if (bw) continue; // no max estimate without your bodyweight
        const e = Math.round(estimate1RM(set.load, set.reps, set.rir));
        if (!r.bestEstimate || e > r.bestEstimate.value) {
          r.bestEstimate = { value: e, load: set.load, reps: set.reps, rir: set.rir, date: s.date };
        }
      }
    }
  }
  return [...out.values()].filter((r) => r.sessions > 0).sort((a, b) => a.liftName.localeCompare(b.liftName));
}

/** Which way the weight moved for next time (a hold can still nudge the weight from today's sets). */
export function weightDirection(a: { oldLoad: number; newLoad: number }): Outcome {
  return a.newLoad > a.oldLoad ? 'increase' : a.newLoad < a.oldLoad ? 'decrease' : 'hold';
}

export function outcomeCounts(s: SessionRecord): Record<Outcome, number> {
  const c: Record<Outcome, number> = { increase: 0, hold: 0, decrease: 0 };
  for (const a of s.adjustments) c[weightDirection(a)] += 1;
  return c;
}

export function setsDone(s: SessionRecord): number {
  return s.groups.reduce((a, g) => a + g.sets.length, 0);
}

/** "Nice" axis ticks covering [min, max], e.g. 300, 310, 320, 330. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) { min -= 5; max += 5; }
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}
