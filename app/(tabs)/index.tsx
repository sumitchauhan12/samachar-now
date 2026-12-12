import React, { useCallback, useRef } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Dimensions,
  Text,
  TouchableOpacity,
  RefreshControl,
  Platform,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNewsStore } from '../../store/newsStore';
import NewsCard from '../../components/NewsCard';
import LoadingCard from '../../components/LoadingCard';
import CategoryBar from '../../components/CategoryBar';
import { Colors } from '../../constants/colors';
import { NewsArticle } from '../../types/news';
import { timeAgoHindi } from '../../services/newsService';

const { height: H } = Dimensions.get('window');

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { articles, loading, error, refreshing, refreshNews, markSeen, offline, offlineSavedAt } = useNewsStore();
  const listRef = useRef<FlatList>(null);

  const TAB_HEIGHT = 60;
  const APP_HEADER_HEIGHT = 54;
  const CATEGORY_BAR_HEIGHT = 58;
  const cardHeight = H - insets.top - TAB_HEIGHT - APP_HEADER_HEIGHT - CATEGORY_BAR_HEIGHT;

  const newCount = articles.filter((a) => a.isNew).length;

  const renderItem = useCallback(
    ({ item, index }: { item: NewsArticle; index: number }) => (
      <View style={{ height: cardHeight }}>
        <NewsCard article={item} index={index} total={articles.length} />
      </View>
    ),
    [cardHeight, articles.length]
  );

  const keyExtractor = useCallback((item: NewsArticle) => item.id, []);

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: cardHeight,
      offset: cardHeight * index,
      index,
    }),
    [cardHeight]
  );

  // Mark an article as seen the moment it fills the screen
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 80 });
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      viewableItems.forEach(({ item }) => {
        if ((item as NewsArticle)?.id) markSeen((item as NewsArticle).id);
      });
    }
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* App Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.appName}>समाचारग्राम</Text>
          {newCount > 0 && (
            <View style={styles.newCountBadge}>
              <Text style={styles.newCountText}>{newCount} नए</Text>
            </View>
          )}
        </View>
      </View>

      {/* Category filter bar */}
      <CategoryBar />

      {offline && articles.length > 0 && (
        <TouchableOpacity testID="offline-banner" style={styles.offlineBanner} onPress={refreshNews}>
          <Text style={styles.offlineText}>
            📴 ऑफ़लाइन — {offlineSavedAt ? timeAgoHindi(new Date(offlineSavedAt).toISOString()) : 'पहले'} की सहेजी खबरें। ताज़ा करने के लिए टैप करें।
          </Text>
        </TouchableOpacity>
      )}

      {/* News feed */}
      {loading && articles.length === 0 ? (
        <FlatList
          key="skeleton"
          data={[1, 2, 3]}
          renderItem={() => <View style={{ height: cardHeight }}><LoadingCard /></View>}
          keyExtractor={(_, i) => `skeleton-${i}`}
          scrollEnabled={false}
        />
      ) : error && articles.length === 0 ? (
        <ErrorView error={error} onRetry={refreshNews} />
      ) : (
        <FlatList
          testID="news-feed"
          key="news"
          ref={listRef}
          data={articles}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemLayout={getItemLayout}
          pagingEnabled
          snapToInterval={cardHeight}
          snapToAlignment="start"
          decelerationRate={Platform.OS === 'ios' ? 'fast' : 0.98}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          windowSize={5}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          viewabilityConfig={viewabilityConfig.current}
          onViewableItemsChanged={onViewableItemsChanged.current}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refreshNews}
              tintColor={Colors.accent}
              colors={[Colors.accent]}
            />
          }
          ListEmptyComponent={
            <View style={[styles.empty, { height: cardHeight }]}>
              <Text style={styles.emptyEmoji}>😶</Text>
              <Text style={styles.emptyText}>कोई समाचार नहीं मिला</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

function ErrorView({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <View testID="feed-error" style={styles.errorContainer}>
      <Text style={styles.errorEmoji}>📡</Text>
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity testID="retry-btn" onPress={onRetry} style={styles.retryBtn}>
        <Text style={styles.retryText}>पुनः प्रयास करें</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.background,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appName: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.accent,
    letterSpacing: -0.5,
  },
  newCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: '#D97706',
  },
  newCountText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },

  offlineBanner: {
    backgroundColor: '#3F2A00',
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  offlineText: {
    color: '#FCD34D',
    fontSize: 12,
    textAlign: 'center',
  },

  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 48,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 16,
  },

  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 32,
  },
  errorEmoji: {
    fontSize: 52,
  },
  errorText: {
    color: Colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    marginTop: 8,
  },
  retryText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
});
