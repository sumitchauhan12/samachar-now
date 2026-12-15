import { useEffect } from 'react';
import { Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { initPush } from '../services/push';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useNewsStore } from '../store/newsStore';
import { Colors } from '../constants/colors';

export default function RootLayout() {
  const { loadBookmarks, loadNews } = useNewsStore();

  useEffect(() => {
    (async () => {
      await loadBookmarks();
      await loadNews('all');
    })();

    // Offer the daily digest once, after the reader has had a moment with the feed.
    // E2E builds skip it so the system dialog never covers the tests.
    const offer = process.env.EXPO_PUBLIC_E2E === '1' ? undefined : setTimeout(() => {
      initPush(() => new Promise<boolean>((resolve) => {
        Alert.alert(
          'दिन की बड़ी खबरें पाएँ?',
          'सुबह, दोपहर और शाम — दिन में 3 बार सबसे ज़्यादा पुष्टि वाली खबर की सूचना। आप इसे कभी भी "संपर्क" टैब में बंद कर सकते हैं।',
          [
            { text: 'अभी नहीं', style: 'cancel', onPress: () => resolve(false) },
            { text: 'हाँ, भेजें', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      }));
    }, 12_000);

    // Tapping a digest notification opens the latest feed.
    const openFeed = () => {
      useNewsStore.getState().setActiveCategory('all');
      useNewsStore.getState().loadNews('all');
      router.replace('/');
    };
    Notifications.getLastNotificationResponseAsync()
      .then((r) => { if (r) { openFeed(); Notifications.clearLastNotificationResponseAsync().catch(() => {}); } })
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(openFeed);
    return () => { if (offer) clearTimeout(offer); sub.remove(); };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: Colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="deep" />
      </Stack>
    </GestureHandlerRootView>
  );
}
