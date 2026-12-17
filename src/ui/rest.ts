// Rest-timer side effects: a local notification when rest ends (for when the app is in the
// background or the phone is locked) and a vibration when it ends with the app open.
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const native = Platform.OS !== 'web';
let configured = false;
let scheduledId: string | null = null;
let generation = 0;

/** Call once at startup. With the app open, the timer vibrates instead of showing a banner. */
export function configureNotifications() {
  if (configured || !native) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: false,
      shouldShowList: false,
    }),
  });
}

/** Ask for notification permission (once). Returns whether notifications are allowed. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!native) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    if (!existing.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === 'granted';
  } catch {
    return false;
  }
}

/** Replace any pending rest notification with one that fires in `seconds`. */
export async function scheduleRestEnd(seconds: number): Promise<void> {
  const mine = ++generation;
  await cancelPending();
  if (!native || seconds < 1) return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: 'Rest is over', body: 'Time for your next set.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(seconds) },
    });
    // If the timer was changed or skipped while this was being scheduled, drop it.
    if (mine !== generation) await Notifications.cancelScheduledNotificationAsync(id);
    else scheduledId = id;
  } catch (e) {
    console.warn('Could not schedule rest notification', e);
  }
}

export async function cancelRestEnd(): Promise<void> {
  generation += 1;
  await cancelPending();
}

async function cancelPending() {
  if (!scheduledId) return;
  const id = scheduledId;
  scheduledId = null;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

export function buzz() {
  if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function tap() {
  if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
