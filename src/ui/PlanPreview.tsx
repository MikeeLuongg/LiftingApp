// Read-only list of a day's planned sets: "Back Squat — Working: 4 × 3 @ 255 lb, RIR 3, rest 3:00".
import { Text, View } from 'react-native';
import { planSession } from '../engine/program';
import type { Lift, PlannedGroup, Program } from '../engine/types';
import { formatLoad, formatRest } from './labels';
import { space, useColors } from './theme';

export function PlanPreview({ program, lifts, dayIndex, plan: given }: {
  program: Program; lifts: Lift[]; dayIndex: number;
  /** Today's fitted plan (location, swaps); defaults to the program's plan for the day. */
  plan?: PlannedGroup[];
}) {
  const c = useColors();
  const plan = given ?? planSession(program, dayIndex);
  const liftOf = (id: string) => lifts.find((l) => l.id === id);
  const nameOf = (id: string) => liftOf(id)?.name ?? 'Deleted lift';

  if (plan.length === 0) return <Text style={{ color: c.textMuted }}>No exercises on this day.</Text>;

  // Group rows by exercise slot so each lift shows once with its set groups underneath.
  const slots: { slotId: string; liftId: string; rows: typeof plan }[] = [];
  for (const g of plan) {
    const last = slots[slots.length - 1];
    if (last && last.slotId === g.slotId) last.rows.push(g);
    else slots.push({ slotId: g.slotId, liftId: g.liftId, rows: [g] });
  }

  return (
    <View style={{ gap: space.md }}>
      {slots.map((s) => (
        <View key={s.slotId} style={{ gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>
            {nameOf(s.liftId)}
            {s.rows[0].swappedFrom ? <Text style={{ fontWeight: '400', color: c.textMuted }}> (instead of {nameOf(s.rows[0].swappedFrom)})</Text> : null}
          </Text>
          {s.rows.map((g) => (
            <View key={g.groupIndex}>
              <Text style={{ fontSize: 14, color: c.textMuted }}>
                {g.label}: {g.sets} × {g.reps}{g.reps < g.repMax ? ` (up to ${g.repMax})` : ''} @ {g.calibrate || (g.load === 0 && liftOf(s.liftId)?.loading !== 'bodyweight') ? 'weight you pick' : formatLoad(g.load, liftOf(s.liftId))} · RIR {g.rir} · rest {formatRest(g.restSec)}
              </Text>
              {g.note ? <Text style={{ fontSize: 13, color: c.warning }}>{g.note}</Text> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
