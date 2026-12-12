import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { useNewsStore } from '../store/newsStore';

export default function RootLayout() {
  const { loadBookmarks, loadNews } = useNewsStore();

  useEffect(() => {
    (async () => {
      await loadBookmarks();
      await loadNews('all');
    })();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0A0A0A' }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="terms" />
      </Stack>
    </GestureHandlerRootView>
  );
}
