import { useEffect } from 'react';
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
