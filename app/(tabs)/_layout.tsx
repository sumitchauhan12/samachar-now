import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { Colors } from '../../constants/colors';
import { TAB_BAR_HEIGHT } from '../../constants/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Vector icons (filled when active, outline when not) read more clearly than
// emoji on low-end screens, and take the tint colour for a clear selected state.
function tabIcon(active: IconName, inactive: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <MaterialCommunityIcons name={focused ? active : inactive} size={26} color={color} />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: TAB_BAR_HEIGHT,
          paddingTop: 4,
          paddingBottom: 6,
        },
        tabBarItemStyle: {
          borderRadius: 12,
          marginHorizontal: 4,
          marginVertical: 2,
        },
        tabBarActiveTintColor: Colors.accentText,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarActiveBackgroundColor: Colors.accentTint,
        tabBarLabelStyle: {
          fontSize: 13,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarButtonTestID: 'tab-index',
          title: 'समाचारग्राम',
          tabBarIcon: tabIcon('newspaper-variant', 'newspaper-variant-outline'),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          tabBarButtonTestID: 'tab-categories',
          title: 'श्रेणी',
          tabBarIcon: tabIcon('view-grid', 'view-grid-outline'),
        }}
      />
      <Tabs.Screen
        name="bookmarks"
        options={{
          tabBarButtonTestID: 'tab-bookmarks',
          title: 'बुकमार्क',
          tabBarIcon: tabIcon('bookmark-multiple', 'bookmark-multiple-outline'),
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          tabBarButtonTestID: 'tab-about',
          title: 'संपर्क',
          tabBarIcon: tabIcon('information', 'information-outline'),
        }}
      />
    </Tabs>
  );
}
