import React, { useRef } from 'react';
import {
  ScrollView,
  Pressable,
  Text,
  StyleSheet,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { CATEGORIES } from '../constants/categories';
import { CATEGORY_BAR_HEIGHT } from '../constants/theme';
import { useNewsStore } from '../store/newsStore';

export default function CategoryBar() {
  const { activeCategory, setActiveCategory } = useNewsStore();
  const scrollRef = useRef<ScrollView>(null);

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <Pressable
              key={cat.id}
              testID={`category-pill-${cat.id}`}
              onPress={() => setActiveCategory(cat.id)}
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [
                styles.pill,
                pressed && !isActive && styles.pillPressed,
                isActive && { backgroundColor: cat.color, borderColor: cat.color },
              ]}
            >
              <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                {cat.nameHindi}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: CATEGORY_BAR_HEIGHT,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  container: {
    paddingHorizontal: 12,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  // 44dp tall + 4dp hitSlop above/below = 52dp touch target
  pill: {
    height: 44,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceRaised,
  },
  pillPressed: {
    backgroundColor: Colors.pressed,
  },
  pillText: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  pillTextActive: {
    color: Colors.onDark,
    fontWeight: '700',
  },
});
