import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import type { ColorValue } from 'react-native';
import { Colors } from '../../constants/colors';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'समाचारग्राम',
          tabBarIcon: ({ color, size }) => (
            <TabIcon emoji="📰" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'श्रेणी',
          tabBarIcon: ({ color, size }) => (
            <TabIcon emoji="🗂️" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookmarks"
        options={{
          title: 'बुकमार्क',
          tabBarIcon: ({ color, size }) => (
            <TabIcon emoji="🔖" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          title: 'संपर्क',
          tabBarIcon: ({ color, size }) => (
            <TabIcon emoji="ℹ️" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

// Simple emoji-based tab icon
function TabIcon({ emoji, color, size }: { emoji: string; color: ColorValue; size: number }) {
  const isActive = color === Colors.accent;
  return (
    <Text style={{ fontSize: size - 4, opacity: isActive ? 1 : 0.5 }}>{emoji}</Text>
  );
}
