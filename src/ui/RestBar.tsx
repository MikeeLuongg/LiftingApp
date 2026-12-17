// Rest timer bar pinned to the bottom of the workout screen.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../store/StoreProvider';
import { formatRest } from './labels';
import { buzz, cancelRestEnd, scheduleRestEnd } from './rest';
import { radius, space, useColors } from './theme';

/** Start, extend or skip the rest timer. */
export function useRestControls() {
  const { data, dispatch } = useStore();
  const rest = data.activeWorkout?.rest ?? null;
  return {
    start(durationSec: number) {
      dispatch({ type: 'setRest', endsAt: Date.now() + durationSec * 1000, durationSec });
      scheduleRestEnd(durationSec);
    },
    add(deltaSec: number) {
      if (!rest) return;
      const endsAt = Math.max(Date.now(), rest.endsAt + deltaSec * 1000);
      // Adding time past the original length stretches the timer, so +15 at 3:00 shows 3:15.
      const durationSec = Math.max(rest.durationSec, Math.ceil((endsAt - Date.now()) / 1000));
      dispatch({ type: 'setRest', endsAt, durationSec });
      scheduleRestEnd((endsAt - Date.now()) / 1000);
    },
    skip() {
      dispatch({ type: 'clearRest' });
      cancelRestEnd();
    },
  };
}

export function RestBar() {
  const { data, dispatch } = useStore();
  const c = useColors();
  const rest = data.activeWorkout?.rest ?? null;
  const controls = useRestControls();
  const [now, setNow] = useState(() => Date.now());
  const firedFor = useRef<number | null>(null);
  const latestEndsAt = useRef<number | undefined>(undefined);
  useEffect(() => { latestEndsAt.current = rest?.endsAt; }, [rest]);

  // Tick from the clock (not a counter), so the time stays right if the phone locks.
  useEffect(() => {
    if (!rest) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 250);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [rest]);

  const remaining = rest ? Math.min(rest.durationSec, Math.max(0, Math.ceil((rest.endsAt - now) / 1000))) : 0;

  // When rest ends: vibrate once, then hide the bar after a few seconds.
  useEffect(() => {
    if (!rest || remaining > 0) return;
    if (firedFor.current !== rest.endsAt) { firedFor.current = rest.endsAt; buzz(); }
    const endsAt = rest.endsAt;
    const t = setTimeout(() => {
      if (latestEndsAt.current === endsAt) dispatch({ type: 'clearRest' });
    }, 4000);
    return () => clearTimeout(t);
  }, [remaining, rest, dispatch]);

  if (!rest) return null;
  const done = remaining === 0;
  const fraction = rest.durationSec > 0 ? Math.min(1, remaining / rest.durationSec) : 0;

  const small = (label: string, onPress: () => void, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: radius.sm, paddingVertical: 10,
        paddingHorizontal: 14, opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: done ? c.success : c.primary, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.sm }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>{done ? 'REST DONE' : 'REST'}</Text>
          <Text style={{ color: '#fff', fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {done ? 'Next set!' : formatRest(remaining)}
          </Text>
        </View>
        {done ? small('Dismiss', controls.skip, 'Dismiss rest timer') : (
          <>
            {small('−15', () => controls.add(-15), 'Remove 15 seconds')}
            {small('+15', () => controls.add(15), 'Add 15 seconds')}
            {small('Skip', controls.skip, 'Skip rest')}
          </>
        )}
      </View>
      <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 2 }}>
        <View style={{ height: 4, width: `${fraction * 100}%`, backgroundColor: '#fff', borderRadius: 2 }} />
      </View>
    </View>
  );
}
