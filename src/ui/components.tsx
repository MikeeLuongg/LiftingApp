// Small shared UI building blocks used by every screen.
import type { ReactNode } from 'react';
import {
  Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type ViewStyle,
} from 'react-native';
import { radius, space, useColors } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return (
    <View style={[{ backgroundColor: c.card, borderRadius: radius.md, padding: space.lg, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]}>
      {children}
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ fontSize: 20, fontWeight: '700', color: c.text }}>{children}</Text>;
}

export function Heading({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{children}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const c = useColors();
  return <Text style={[{ fontSize: 15, color: muted ? c.textMuted : c.text, lineHeight: 21 }, style]}>{children}</Text>;
}

type ButtonKind = 'primary' | 'secondary' | 'danger';

export function Button({ label, onPress, kind = 'primary', disabled }: {
  label: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.danger : c.chip;
  const fg = kind === 'secondary' ? c.text : c.primaryText;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        borderRadius: radius.sm, paddingVertical: 14, paddingHorizontal: space.lg, alignItems: 'center',
      })}
    >
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        backgroundColor: selected ? c.primary : c.chip, borderRadius: 999,
        paddingVertical: 8, paddingHorizontal: 14,
      }}
    >
      <Text style={{ color: selected ? c.primaryText : c.text, fontSize: 14, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
}

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: c.text }}>{label}</Text>
      <TextInput
        placeholderTextColor={c.textMuted}
        {...input}
        style={{
          borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, padding: space.md,
          fontSize: 16, color: c.text, backgroundColor: c.card,
        }}
      />
      {hint ? <Text style={{ fontSize: 13, color: c.textMuted }}>{hint}</Text> : null}
    </View>
  );
}

export function Stepper({ label, value, min, max, onChange, format, step = 1 }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void; format?: (v: number) => string; step?: number;
}) {
  const c = useColors();
  const btn = (txt: string, next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${txt === '−' ? 'Decrease' : 'Increase'} ${label}`}
      disabled={disabled}
      onPress={() => onChange(next)}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}
    >
      <Text style={{ fontSize: 22, color: c.text }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ fontSize: 15, color: c.text, flex: 1 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {btn('−', Math.max(min, value - step), value <= min)}
        <Text style={{ fontSize: 17, fontWeight: '600', color: c.text, minWidth: 28, textAlign: 'center' }}>
          {format ? format(value) : value}
        </Text>
        {btn('+', Math.min(max, value + step), value >= max)}
      </View>
    </View>
  );
}

export function Notice({ children, kind = 'warning' }: { children: ReactNode; kind?: 'warning' | 'info' }) {
  const c = useColors();
  return (
    <View style={{ backgroundColor: kind === 'warning' ? c.warningBg : c.chip, borderRadius: radius.sm, padding: space.md }}>
      <Text style={{ color: kind === 'warning' ? c.warning : c.text, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, style]}>{children}</View>;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <Heading>{title}</Heading>
      <Body muted style={{ textAlign: 'center' }}>{body}</Body>
      {action ? <View style={{ alignSelf: 'stretch', marginTop: space.sm }}>{action}</View> : null}
    </Card>
  );
}

/** Yes/no confirmation that works on iPhone (Alert) and in a browser (window.confirm). */
export function confirm(
  title: string, message: string, confirmLabel: string, onConfirm: () => void,
  opts: { destructive?: boolean; onCancel?: () => void } = {},
) {
  const { destructive = true, onCancel } = opts;
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    else onCancel?.();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: onCancel },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

/** Simple message box for errors. */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') { globalThis.alert?.(`${title}\n\n${message}`); return; }
  Alert.alert(title, message);
}
