// Full-screen exercise library: search, filter by muscle and by what a location has.
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { evidenceNote } from '../engine/evidence';
import { LIBRARY } from '../engine/library';
import { hasEquipment, resolveLibraryLift } from '../engine/locations';
import type { Lift, Location, Muscle } from '../engine/types';
import { Button, Chip, ChipRow, Heading } from './components';
import { equipmentSummary, maxLabel, MUSCLE_LABEL, MUSCLES } from './labels';
import { radius, space, useColors } from './theme';

interface Item {
  key: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  equipment?: Lift['equipment'];
  pick: () => { lift: Lift; isNew: boolean };
  detail: string;
  /** Why research favors it, if it does. */
  research?: string;
}

export function ExercisePicker({ visible, lifts, location, onPick, onClose }: {
  visible: boolean;
  lifts: Lift[];
  /** Filter to what this location has (can be switched off). */
  location?: Location;
  /** isNew: the lift was made from the library and still needs saving. */
  onPick: (lift: Lift, isNew: boolean) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [onlyHere, setOnlyHere] = useState(true);

  const q = query.trim().toLowerCase();
  const matches = (x: Pick<Item, 'name' | 'primary' | 'secondary'>) =>
    (!q || x.name.toLowerCase().includes(q)) && (!muscle || x.primary.includes(muscle) || x.secondary.includes(muscle));
  const filtering = !!location && onlyHere;
  const byName = (a: Item, b: Item) => a.name.localeCompare(b.name);

  const owned = new Set(lifts.map((l) => l.libraryId).filter(Boolean));
  const yours: Item[] = lifts.filter(matches).map((l) => ({
    key: l.id, name: l.name, primary: l.primary, secondary: l.secondary, equipment: l.equipment,
    pick: () => ({ lift: l, isNew: false }), detail: `Your max: ${maxLabel(l)}`, research: evidenceNote(l.libraryId),
  }));
  const library: Item[] = LIBRARY.filter((e) => !owned.has(e.id) && matches(e)).map((e) => ({
    key: e.id, name: e.name, primary: e.primary, secondary: e.secondary, equipment: e.equipment,
    pick: () => resolveLibraryLift(lifts, e), detail: e.primary.map((m) => MUSCLE_LABEL[m]).join(', '), research: evidenceNote(e.id),
  }));
  const here = (x: Item) => hasEquipment(x, location);
  const shownYours = yours.filter((x) => !filtering || here(x)).sort(byName);
  const shownLibrary = library.filter((x) => !filtering || here(x)).sort(byName);

  function choose(x: Item) {
    const { lift, isNew } = x.pick();
    onPick(lift, isNew);
    setQuery('');
  }

  const row = (x: Item) => {
    const missing = location && !here(x);
    return (
      <Pressable
        key={x.key}
        accessibilityRole="button"
        accessibilityLabel={`Add ${x.name}`}
        onPress={() => choose(x)}
        style={({ pressed }) => ({ paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.border, gap: 2, opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{x.name}</Text>
        <Text style={{ fontSize: 13, color: c.textMuted }}>{x.detail} · {equipmentSummary(x.equipment)}</Text>
        {x.research ? <Text style={{ fontSize: 13, color: c.success }}>★ Research pick: {x.research}</Text> : null}
        {missing ? <Text style={{ fontSize: 13, color: c.warning }}>Not available at {location.name}</Text> : null}
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: space.lg }}>
        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Heading>Exercise library</Heading>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: c.primary }}>Close</Text>
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search exercises"
            placeholderTextColor={c.textMuted}
            accessibilityLabel="Search exercises"
            autoCorrect={false}
            style={{
              borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, paddingHorizontal: space.md,
              paddingVertical: space.sm, fontSize: 16, color: c.text, backgroundColor: c.card,
            }}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            <Chip label="All muscles" selected={!muscle} onPress={() => setMuscle(null)} />
            {MUSCLES.map((m) => <Chip key={m} label={MUSCLE_LABEL[m]} selected={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} />)}
          </ScrollView>
          {location ? (
            <ChipRow>
              <Chip label={`Only what ${location.name} has`} selected={onlyHere} onPress={() => setOnlyHere(!onlyHere)} />
            </ChipRow>
          ) : null}
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {shownYours.length > 0 ? (
            <>
              <Text style={{ fontSize: 13, fontWeight: '700', color: c.textMuted }}>YOUR LIFTS</Text>
              {shownYours.map(row)}
            </>
          ) : null}
          <Text style={{ fontSize: 13, fontWeight: '700', color: c.textMuted, marginTop: shownYours.length > 0 ? space.lg : 0 }}>
            LIBRARY · {shownLibrary.length}
          </Text>
          {shownLibrary.map(row)}
          {shownYours.length + shownLibrary.length === 0 ? (
            <View style={{ paddingVertical: space.lg, gap: space.sm }}>
              <Text style={{ color: c.textMuted }}>No exercises match.</Text>
              {filtering ? <Button label="Show exercises for any equipment" kind="secondary" onPress={() => setOnlyHere(false)} /> : null}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
