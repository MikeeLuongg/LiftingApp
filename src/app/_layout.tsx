import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { StoreProvider, useStore } from '../store/StoreProvider';
import { configureNotifications } from '../ui/rest';
import { useColors } from '../ui/theme';

configureNotifications();

function AppStack() {
  const { ready } = useStore();
  const c = useColors();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.text },
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="lift/[id]" options={{ title: 'Lift', presentation: 'modal' }} />
      <Stack.Screen name="location/[id]" options={{ title: 'Location', presentation: 'modal' }} />
      <Stack.Screen name="program/new" options={{ title: 'New program' }} />
      <Stack.Screen name="workout/new" options={{ title: 'One-off workout', presentation: 'modal' }} />
      <Stack.Screen name="program/[id]" options={{ title: 'Program' }} />
      <Stack.Screen name="session/[id]" options={{ title: 'Workout summary' }} />
      <Stack.Screen name="backup" options={{ title: 'Backup' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="auto" />
      <AppStack />
    </StoreProvider>
  );
}
