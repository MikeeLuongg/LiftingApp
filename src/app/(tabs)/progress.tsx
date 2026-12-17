// Progress: estimated max over time, sets per muscle in the last 7 days, and personal records.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { GOALS } from '../../engine/goals';
import type { Muscle } from '../../engine/types';
import { isBodyweight } from '../../engine/locations';
import { formatLoad } from '../../ui/labels';
import { estimatedMaxHistory, personalRecords, setsLast7Days } from '../../store/stats';
import { useActiveProgram, useStore } from '../../store/StoreProvider';
import { EstimatedMaxChart, PointsTable, SetsPerMuscleChart } from '../../ui/charts';
import { Body, Card, Chip, ChipRow, EmptyState, Heading, Screen } from '../../ui/components';
import { space, useColors } from '../../ui/theme';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function ProgressScreen() {
  const { data } = useStore();
  const c = useColors();
  const program = useActiveProgram();
  const records = personalRecords(data.sessions, new Set(data.lifts.filter(isBodyweight).map((l) => l.id)));
  const charted = records.filter((r) => estimatedMaxHistory(data.sessions, r.liftId).points.length > 0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  if (data.sessions.length === 0) {
    return (
      <Screen>
        <EmptyState title="No workouts yet" body="Finish your first workout and your estimated maxes, weekly sets and personal records will show up here." />
      </Screen>
    );
  }

  const liftId = picked && charted.some((r) => r.liftId === picked) ? picked : charted[0]?.liftId;
  const liftName = charted.find((r) => r.liftId === liftId)?.liftName ?? '';
  const history = liftId ? estimatedMaxHistory(data.sessions, liftId) : { start: null, points: [] };
  const lastValue = history.points[history.points.length - 1]?.value;
  const change = history.start !== null && lastValue !== undefined ? lastValue - history.start : null;

  const totals = (Object.entries(setsLast7Days(data.sessions, data.lifts, new Date())) as [Muscle, number][])
    .sort((a, b) => b[1] - a[1]);
  const band = (program && GOALS[program.goal].weeklySetBand) || [10, 20];

  return (
    <Screen>
      {charted.length > 0 ? (
        <Card>
          <Heading>Estimated max</Heading>
          {charted.length > 1 ? (
            <ChipRow>
              {charted.map((r) => (
                <Chip key={r.liftId} label={r.liftName} selected={r.liftId === liftId} onPress={() => setPicked(r.liftId)} />
              ))}
            </ChipRow>
          ) : null}
          <Body muted>
            {liftName}
            {change !== null ? ` · ${change > 0 ? '+' : ''}${change} lb since you started` : ''}
            {' · press and drag the chart to read a date'}
          </Body>
          <EstimatedMaxChart points={history.points} start={history.start} liftName={liftName} />
          <Chip label={showTable ? 'Hide table' : 'Show as table'} selected={showTable} onPress={() => setShowTable(!showTable)} />
          {showTable ? <PointsTable points={history.points} /> : null}
        </Card>
      ) : null}

      <Card>
        <Heading>Sets in the last 7 days</Heading>
        {totals.length > 0 ? (
          <>
            <SetsPerMuscleChart totals={totals} band={band} />
            <Body muted>
              Dashed lines mark {band[0]}–{band[1]} sets a week, the usual target for muscle growth. Helper muscles count half.
            </Body>
          </>
        ) : <Body muted>No sets logged in the last 7 days.</Body>}
      </Card>

      <Card>
        <Heading>Personal records</Heading>
        {records.map((r) => (
          <View key={r.liftId} style={{ gap: 2, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{r.liftName}</Text>
            {r.heaviest ? (
              <Body>Heaviest set: {formatLoad(r.heaviest.load, data.lifts.find((l) => l.id === r.liftId))} × {r.heaviest.reps} <Text style={{ color: c.textMuted }}>({shortDate(r.heaviest.date)})</Text></Body>
            ) : null}
            {r.bestEstimate ? (
              <Body>
                Best estimated max: {r.bestEstimate.value} lb{' '}
                <Text style={{ color: c.textMuted }}>
                  from {r.bestEstimate.load} × {r.bestEstimate.reps} @ RIR {r.bestEstimate.rir >= 4 ? '4+' : r.bestEstimate.rir} ({shortDate(r.bestEstimate.date)})
                </Text>
              </Body>
            ) : null}
            <Text style={{ fontSize: 13, color: c.textMuted }}>{r.sessions} workout{r.sessions === 1 ? '' : 's'}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
