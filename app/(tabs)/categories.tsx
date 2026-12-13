import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../../constants/colors';
import { CATEGORIES } from '../../constants/categories';
import { useNewsStore } from '../../store/newsStore';

const { width: W } = Dimensions.get('window');
const CARD_SIZE = (W - 48) / 2; // 2 columns, 12px padding + 24 gap

export default function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const { setActiveCategory, activeCategory } = useNewsStore();

  const handleSelect = (catId: string) => {
    setActiveCategory(catId);
    router.push('/');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>श्रेणियाँ</Text>
        <Text style={styles.subtitle}>अपनी पसंद का विषय चुनें</Text>
      </View>

      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <Pressable
              key={cat.id}
              testID={`category-card-${cat.id}`}
              onPress={() => handleSelect(cat.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [
                styles.card,
                {
                  width: CARD_SIZE,
                  height: CARD_SIZE * 0.75,
                  backgroundColor: isActive ? cat.color + '1F' : pressed ? Colors.pressed : Colors.surfaceRaised,
                  borderColor: isActive ? cat.color : Colors.border,
                  borderWidth: isActive ? 2 : 1,
                },
              ]}
            >
              <Text style={styles.cardEmoji}>{cat.emoji}</Text>
              <Text style={[styles.cardNameHindi, isActive && { color: cat.color }]}>
                {cat.nameHindi}
              </Text>
              <Text style={styles.cardNameEn}>{cat.nameEnglish}</Text>

              {isActive && (
                <View style={[styles.activeBadge, { backgroundColor: cat.color }]}>
                  <Text style={styles.activeBadgeText}>चुना गया</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 28,
    lineHeight: 40,
    fontWeight: '800',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    paddingTop: 16,
    gap: 12,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    justifyContent: 'flex-end',
    position: 'relative',
    overflow: 'hidden',
  },
  cardEmoji: {
    fontSize: 32,
    marginBottom: 6,
  },
  cardNameHindi: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '700',
    color: Colors.text,
  },
  cardNameEn: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 1,
    fontWeight: '500',
  },
  activeBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  activeBadgeText: {
    color: Colors.onDark,
    fontSize: 12,
    fontWeight: '700',
  },
});
