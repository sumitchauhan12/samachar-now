import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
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
          <View style={[styles.thumbPlaceholder, { backgroundColor: cat.color + '22' }]}>
            <Text style={{ fontSize: 22 }}>{getCategoryEmoji(item.category)}</Text>
          </View>
        )}

        {/* Text */}
        <View style={styles.itemContent}>
          <View style={[styles.catChip, { backgroundColor: cat.color + '33' }]}>
            <Text style={[styles.catChipText, { color: cat.color }]}>{cat.nameHindi}</Text>
          </View>
          <TouchableOpacity onPress={() => item.url && Linking.openURL(item.url)}>
            <Text style={styles.itemTitle} numberOfLines={2}>
              {item.titleHindi || item.title}
            </Text>
          </TouchableOpacity>
          <View style={styles.itemMeta}>
            <Text style={styles.metaText}>{item.source}</Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaText}>{timeAgoHindi(item.publishedAt)}</Text>
          </View>
        </View>

        {/* Remove bookmark */}
        <TouchableOpacity
          testID="bookmark-remove"
          onPress={() => toggleBookmark(item)}
          style={styles.removeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.removeIcon}>✕</Text>
        </TouchableOpacity>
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

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  thumb: {
    width: 80,
    height: 70,
    borderRadius: 10,
    flexShrink: 0,
  },
  thumbPlaceholder: {
    width: 80,
    height: 70,
    borderRadius: 10,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
    gap: 5,
  },
  catChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  catChipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 20,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  metaDot: {
    color: Colors.textMuted,
    fontSize: 11,
  },

  removeBtn: {
    padding: 4,
    alignSelf: 'flex-start',
  },
  removeIcon: {
    fontSize: 14,
    color: Colors.textMuted,
  },

  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginHorizontal: 16,
  },

  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 56,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  emptyHint: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
});
