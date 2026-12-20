import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { supabase } from './supabase';

/**
 * Private notifications.
 *
 * Every push LanDu sends reads only "LanDu / You have a new update. Sign in to view it." and
 * carries a random reference. No names, tests, results or doctors ever reach the lock screen,
 * the notification list, or Apple's and Google's servers. The details open in Updates, inside
 * the app, after sign-in (and the fingerprint lock, if it is on).
 */

export const UPDATES_CHANNEL = 'updates';

let currentToken: string | null = null;
let pendingRef: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(UPDATES_CHANNEL, {
    name: 'Updates',
    description: 'A private nudge that something new is waiting. It never says what.',
    importance: Notifications.AndroidImportance.HIGH,
    // Even the generic words stay hidden on a locked phone with a secure lock screen.
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    showBadge: true,
  });
}

/** Ask for permission (once), get this phone's push address and link it to the signed-in user. */
export async function registerThisPhone(): Promise<void> {
  if (!Device.isDevice) return;
  try {
    await ensureChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token) return;
    const { error } = await supabase.rpc('register_push_device', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (!error) currentToken = token;
  } catch (e) {
    // Push needs Google's push service set up for this app; without it the inbox still works.
    if (__DEV__) console.warn('[push] not registered', e);
  }
}

/** Sign out, first unlinking this phone so the next person to use it gets none of our nudges. */
export async function signOut(): Promise<void> {
  const token = currentToken;
  currentToken = null;
  if (token) await supabase.rpc('unregister_push_device', { p_token: token }).then(() => undefined, () => undefined);
  await Notifications.setBadgeCountAsync(0).catch(() => false);
  await supabase.auth.signOut();
}

/** A tapped notification waits here until the person has signed in and unlocked. */
export function rememberTapped(ref: unknown) {
  if (typeof ref === 'string' && /^[0-9a-f-]{36}$/i.test(ref)) pendingRef = ref;
}

export function takeTapped(): string | null {
  const ref = pendingRef;
  pendingRef = null;
  return ref;
}
