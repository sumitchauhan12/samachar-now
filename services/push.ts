import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BACKEND_URL } from './newsService';

/**
 * Daily news digest notifications (about 8 AM, 1 PM and 7 PM India time).
 * The only thing stored on our server is the Expo push token, which is needed
 * to deliver them; turning notifications off deletes it there.
 */
const ENABLED_KEY = 'push_enabled_v1';   // 'on' | 'off'
const ASKED_KEY = 'push_asked_v1';
export const DIGEST_CHANNEL = 'digest';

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
  // Android 13+: the channel must exist before asking for a token, or no prompt appears.
  await Notifications.setNotificationChannelAsync(DIGEST_CHANNEL, {
    name: 'दिन की बड़ी खबरें',
    description: 'दिन में 3 बार सबसे ज़्यादा पुष्टि वाली खबर',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function getToken(): Promise<string | null> {
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch {
    return null;
  }
}

async function tellBackend(token: string, enabled: boolean): Promise<boolean> {
  if (!BACKEND_URL) return false;
  try {
    const res = await fetch(`${BACKEND_URL}/api/push/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, enabled }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function isPushEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ENABLED_KEY).catch(() => null)) === 'on';
}

/** Turn the digest on (asks Android for permission) or off. Returns the resulting state. */
export async function setPushEnabled(enabled: boolean): Promise<boolean> {
  await ensureChannel();
  if (!enabled) {
    const token = await getToken();
    if (token) await tellBackend(token, false);
    await AsyncStorage.setItem(ENABLED_KEY, 'off').catch(() => {});
    return false;
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) {
    await AsyncStorage.setItem(ENABLED_KEY, 'off').catch(() => {});
    return false;
  }
  const token = await getToken();
  if (!token || !(await tellBackend(token, true))) return false;
  await AsyncStorage.setItem(ENABLED_KEY, 'on').catch(() => {});
  return true;
}

/**
 * First launch: offer the digest once. Later launches: re-send the token so
 * the server's copy stays fresh (tokens can rotate).
 */
export async function initPush(askFirstTime: () => Promise<boolean>): Promise<void> {
  try {
    const asked = await AsyncStorage.getItem(ASKED_KEY);
    if (!asked) {
      await AsyncStorage.setItem(ASKED_KEY, '1');
      if (await askFirstTime()) await setPushEnabled(true);
      return;
    }
    if (await isPushEnabled()) {
      await ensureChannel();
      const token = await getToken();
      if (token) await tellBackend(token, true);
    }
  } catch {}
}
