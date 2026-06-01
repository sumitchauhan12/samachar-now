import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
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

const CATEGORY_EMOJIS: Record<string, string> = {
  all: '📰',
  india: '🇮🇳',
  world: '🌍',
  sports: '🏆',
  entertainment: '🎬',
  tech: '💻',
  business: '📈',
  health: '❤️',
};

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
            <TouchableOpacity
              key={cat.id}
              onPress={() => handleSelect(cat.id)}
              style={[
                styles.card,
                {
                  width: CARD_SIZE,
                  height: CARD_SIZE * 0.75,
                  backgroundColor: isActive ? cat.color + '33' : Colors.card,
                  borderColor: isActive ? cat.color : Colors.border,
                },
              ]}
              activeOpacity={0.75}
            >
              <Text style={styles.cardEmoji}>{CATEGORY_EMOJIS[cat.id] || '📰'}</Text>
              <Text style={[styles.cardNameHindi, isActive && { color: cat.color }]}>
                {cat.nameHindi}
              </Text>
              <Text style={styles.cardNameEn}>{cat.nameEnglish}</Text>

              {isActive && (
                <View style={[styles.activeBadge, { backgroundColor: cat.color }]}>
                  <Text style={styles.activeBadgeText}>चुना गया</Text>
                </View>
              )}
            </TouchableOpacity>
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
    fontSize: 26,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 4,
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
    borderWidth: 1,
    padding: 16,
    justifyContent: 'flex-end',
    position: 'relative',
    overflow: 'hidden',
  },
  cardEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  cardNameHindi: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  cardNameEn: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  activeBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  activeBadgeText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: '700',
  },
});
