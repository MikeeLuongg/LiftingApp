// Charts for the Progress tab, drawn with react-native-svg.
// Specs follow the data-viz guidelines: 2px lines, an end dot (r=4) with a 2px surface ring,
// a 1px solid grid, dashed 1.5px reference lines in the secondary text color, bars at most
// 24px thick with a 4px rounded end, values at the tip, and text in text colors only.
import { useState } from 'react';
import { Platform, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { niceTicks, type Point } from '../store/stats';
import { MUSCLE_LABEL } from './labels';
import type { Muscle } from '../engine/types';
import { space, useColors } from './theme';

// Chart text uses the system sans-serif (SVG text otherwise falls back to a serif in browsers).
const FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Helvetica, Arial, sans-serif' : undefined;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** Estimated max over time: one line, the start as a dashed reference, press and drag to read values. */
export function EstimatedMaxChart({ points, start, liftName }: { points: Point[]; start: number | null; liftName: string }) {
  const c = useColors();
  const [width, onLayout] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const height = 190;
  const pad = { left: 40, right: 58, top: 26, bottom: 24 };

  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values, start ?? Infinity), Math.max(...values, start ?? -Infinity));
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const plotW = Math.max(1, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const times = points.map((p) => new Date(p.date).getTime());
  const t0 = times[0];
  const t1 = times[times.length - 1];
  const x = (i: number) => pad.left + (t1 === t0 ? plotW / 2 : ((times[i] - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = points.length > 1
    ? `${line} L${x(points.length - 1).toFixed(1)},${pad.top + plotH} L${x(0).toFixed(1)},${pad.top + plotH} Z`
    : '';
  const last = points.length - 1;

  // Press and drag: snap to the nearest session by x.
  const pick = (e: GestureResponderEvent) => {
    const lx = e.nativeEvent.locationX;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - lx) < Math.abs(x(best) - lx)) best = i;
    setActive(best);
  };

  const first = values[0];
  const lastValue = values[last];
  const a11y = `Estimated max for ${liftName}: ${start ?? first} lb at the start, ${lastValue} lb now, over ${points.length} session${points.length === 1 ? '' : 's'}.`;
  const shown = active ?? null;

  return (
    <View onLayout={onLayout} accessible accessibilityLabel={a11y} style={{ height }}>
      {width > 0 && points.length > 0 ? (
        <>
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <Line key={t} x1={pad.left} x2={pad.left + plotW} y1={y(t)} y2={y(t)} stroke={c.border} strokeWidth={1} />
            ))}
            {ticks.map((t) => (
              <SvgText fontFamily={FONT} key={`l${t}`} x={pad.left - 6} y={y(t) + 4} fontSize={11} fill={c.textMuted} textAnchor="end">{t}</SvgText>
            ))}
            {area ? <Path d={area} fill={c.primary} fillOpacity={0.1} /> : null}
            {start !== null ? (
              <>
                <Line x1={pad.left} x2={pad.left + plotW} y1={y(start)} y2={y(start)} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="6 4" />
                <SvgText fontFamily={FONT} x={pad.left + plotW + 6} y={y(start) + 4} fontSize={11} fill={c.textMuted}>Start {start}</SvgText>
              </>
            ) : null}
            <Path d={line} stroke={c.primary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {shown !== null ? (
              <Line x1={x(shown)} x2={x(shown)} y1={pad.top} y2={pad.top + plotH} stroke={c.textMuted} strokeWidth={1} />
            ) : null}
            <Circle cx={x(shown ?? last)} cy={y(values[shown ?? last])} r={4} fill={c.primary} stroke={c.card} strokeWidth={2} />
            {shown === null ? (
              <SvgText fontFamily={FONT} x={x(last) + 8} y={y(lastValue) + 4} fontSize={13} fontWeight="700" fill={c.text}>{lastValue} lb</SvgText>
            ) : null}
            <SvgText fontFamily={FONT} x={pad.left} y={height - 6} fontSize={11} fill={c.textMuted}>{shortDate(points[0].date)}</SvgText>
            {last > 0 ? (
              <SvgText fontFamily={FONT} x={pad.left + plotW} y={height - 6} fontSize={11} fill={c.textMuted} textAnchor="end">{shortDate(points[last].date)}</SvgText>
            ) : null}
          </Svg>
          {shown !== null ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: Math.min(Math.max(0, x(shown) - 50), width - 100), width: 100, alignItems: 'center', backgroundColor: c.card, borderRadius: 6, borderWidth: 1, borderColor: c.border, paddingVertical: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: c.text }}>{values[shown]} lb</Text>
              <Text style={{ fontSize: 11, color: c.textMuted }}>{shortDate(points[shown].date)}</Text>
            </View>
          ) : null}
          {/* Touch layer, larger than the line itself: press anywhere on the plot. */}
          <View
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={pick}
            onResponderMove={pick}
            onResponderRelease={() => setActive(null)}
            onResponderTerminate={() => setActive(null)}
          />
        </>
      ) : null}
    </View>
  );
}

/** Horizontal bars of sets per muscle, with dashed reference lines at the target band. */
export function SetsPerMuscleChart({ totals, band }: { totals: [Muscle, number][]; band: [number, number] }) {
  const c = useColors();
  const [width, onLayout] = useWidth();
  const rowH = 28;
  const barH = 14;
  const top = 18;
  const labelW = 88;
  const valueW = 40;
  const height = top + totals.length * rowH;
  const maxV = Math.max(band[1] + 2, ...totals.map(([, n]) => n));
  const plotW = Math.max(1, width - labelW - valueW);
  const xs = (v: number) => labelW + (v / maxV) * plotW;

  // A bar with a square base and a 4px rounded end.
  const bar = (len: number, yTop: number) => {
    const x0 = labelW;
    const x1 = labelW + len;
    const r = Math.min(4, len / 2, barH / 2);
    return `M${x0},${yTop} H${x1 - r} Q${x1},${yTop} ${x1},${yTop + r} V${yTop + barH - r} Q${x1},${yTop + barH} ${x1 - r},${yTop + barH} H${x0} Z`;
  };

  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityLabel={`Sets in the last 7 days: ${totals.map(([m, n]) => `${MUSCLE_LABEL[m]} ${n}`).join(', ')}.`}
      style={{ height }}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          {totals.map(([m, n], i) => {
            const yTop = top + i * rowH + (rowH - barH) / 2;
            const len = (n / maxV) * plotW;
            return (
              <G key={m}>
                <SvgText fontFamily={FONT} x={0} y={yTop + barH - 2} fontSize={13} fill={c.text}>{MUSCLE_LABEL[m]}</SvgText>
                {len > 0 ? <Path d={bar(len, yTop)} fill={c.primary} /> : null}
                <SvgText fontFamily={FONT} x={labelW + len + 6} y={yTop + barH - 2} fontSize={13} fontWeight="600" fill={c.text}>{n}</SvgText>
              </G>
            );
          })}
          {band.map((b) => (
            <G key={`b${b}`}>
              <Line x1={xs(b)} x2={xs(b)} y1={top - 4} y2={height} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="6 4" />
              <SvgText fontFamily={FONT} x={xs(b)} y={11} fontSize={11} fill={c.textMuted} textAnchor="middle">{b}</SvgText>
            </G>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

/** The chart's data as a plain table, so nothing depends on reading the chart. */
export function PointsTable({ points }: { points: Point[] }) {
  const c = useColors();
  return (
    <View style={{ gap: 2, marginTop: space.xs }}>
      {[...points].reverse().map((p) => (
        <View key={p.date} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 14, color: c.textMuted }}>{shortDate(p.date)}</Text>
          <Text style={{ fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] }}>{p.value} lb</Text>
        </View>
      ))}
    </View>
  );
}
