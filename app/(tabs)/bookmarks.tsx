import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Image,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { MIN_TAP } from '../../constants/theme';
import { useNewsStore } from '../../store/newsStore';
import { NewsArticle } from '../../types/news';
import { getCategoryById } from '../../constants/categories';
import { timeAgoHindi } from '../../services/newsService';

export default function BookmarksScreen() {
  const insets = useSafeAreaInsets();
  const { bookmarkedArticles, toggleBookmark } = useNewsStore();

  const renderItem = ({ item }: { item: NewsArticle }) => {
    const cat = getCategoryById(item.category);
    return (
      <View style={styles.item}>
        {/* Thumbnail */}
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={[styles.thumbPlaceholder, { backgroundColor: cat.color + '1F' }]}>
            <Text style={{ fontSize: 22 }}>{getCategoryEmoji(item.category)}</Text>
          </View>
        )}

        {/* Text */}
        <View style={styles.itemContent}>
          <View style={[styles.catChip, { backgroundColor: cat.color + '1F' }]}>
            <Text style={[styles.catChipText, { color: cat.color }]}>{cat.nameHindi}</Text>
          </View>
          <Pressable
            onPress={() => item.url && Linking.openURL(item.url)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.titleBtn, pressed && styles.pressed]}
          >
            <Text style={styles.itemTitle} numberOfLines={3}>
              {item.titleHindi || item.title}
            </Text>
          </Pressable>
          <View style={styles.itemMeta}>
            <Text style={styles.metaText}>{item.source}</Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>{timeAgoHindi(item.publishedAt)}</Text>
          </View>
        </View>

        {/* Remove bookmark */}
        <Pressable
          testID="bookmark-remove"
          onPress={() => toggleBookmark(item)}
          accessibilityRole="button"
          accessibilityLabel="बुकमार्क हटाएँ"
          style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="close" size={24} color={Colors.textSecondary} />
          <Text style={styles.removeLabel}>हटाएँ</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>बुकमार्क</Text>
        <Text testID="bookmarks-count" style={styles.subtitle}>
          {bookmarkedArticles.length > 0
            ? `${bookmarkedArticles.length} सहेजे गए लेख`
            : 'कुछ नहीं सहेजा गया'}
        </Text>
      </View>

      <FlatList
        data={bookmarkedArticles}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 20 }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🔖</Text>
            <Text style={styles.emptyTitle}>कोई बुकमार्क नहीं</Text>
            <Text style={styles.emptyHint}>
              समाचार कार्ड पर 🔖 दबाएँ{'\n'}और बाद में पढ़ें
            </Text>
          </View>
        }
      />
    </View>
  );
}

function getCategoryEmoji(catId: string): string {
  const map: Record<string, string> = {
    all: '📰', india: '🇮🇳', world: '🌍', sports: '🏆',
    entertainment: '🎬', tech: '💻', business: '📈', health: '❤️',
  };
  return map[catId] ?? '📰';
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

  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 14,
    gap: 12,
  },
  thumb: {
    width: 88,
    height: 76,
    borderRadius: 10,
    flexShrink: 0,
    backgroundColor: Colors.pressed,
  },
  thumbPlaceholder: {
    width: 88,
    height: 76,
    borderRadius: 10,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
    gap: 6,
  },
  catChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  titleBtn: {
    borderRadius: 6,
  },
  itemTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 27,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  metaDot: {
    color: Colors.textMuted,
    fontSize: 14,
  },

  removeBtn: {
    width: 56,
    minHeight: MIN_TAP + 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  pressed: {
    backgroundColor: Colors.pressed,
  },

  separator: {
    height: 1,
    backgroundColor: Colors.border,
    marginHorizontal: 16,
  },

  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 56,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  emptyHint: {
    fontSize: 17,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
  },
});
