import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Dimensions,
  Text,
  Pressable,
  RefreshControl,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNewsStore } from '../../store/newsStore';
import NewsCard from '../../components/NewsCard';
import LoadingCard from '../../components/LoadingCard';
import CategoryBar from '../../components/CategoryBar';
import HistoryView from '../../components/HistoryView';
import { Colors } from '../../constants/colors';
import { TAB_BAR_HEIGHT, APP_HEADER_HEIGHT, CATEGORY_BAR_HEIGHT, MIN_TAP } from '../../constants/theme';
import { NewsArticle } from '../../types/news';
import { timeAgoHindi } from '../../services/newsService';

const { height: H } = Dimensions.get('window');

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { articles, loading, error, refreshing, refreshNews, markSeen, offline, offlineSavedAt, activeCategory } = useNewsStore();
  const listRef = useRef<FlatList>(null);

  // Each card must be exactly as tall as the visible feed area, or paging drifts
  // (Android edge-to-edge adds a bottom inset under the tab bar; the offline banner
  // also takes space). Measure the real area; the formula is only a first-frame guess.
  const [feedHeight, setFeedHeight] = useState(0);
  const estimated = H - insets.top - insets.bottom - TAB_BAR_HEIGHT - APP_HEADER_HEIGHT - CATEGORY_BAR_HEIGHT;
  const cardHeight = Math.floor(feedHeight || estimated);
  const onFeedLayout = useCallback((e: { nativeEvent: { layout: { height: number } } }) => {
    const h = Math.floor(e.nativeEvent.layout.height);
    setFeedHeight((prev) => (Math.abs(prev - h) > 1 ? h : prev));
  }, []);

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
        <Pressable
          testID="offline-banner"
          onPress={refreshNews}
          accessibilityRole="button"
          style={({ pressed }) => [styles.offlineBanner, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.offlineText}>
            📴 ऑफ़लाइन — {offlineSavedAt ? timeAgoHindi(new Date(offlineSavedAt).toISOString()) : 'पहले'} की सहेजी खबरें। ताज़ा करने के लिए टैप करें।
          </Text>
        </Pressable>
      )}

      {/* News feed — sized by its real on-screen area */}
      <View style={styles.feed} onLayout={onFeedLayout}>
      {activeCategory === 'history' ? (
        <HistoryView />
      ) : loading && articles.length === 0 ? (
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
          // Cards are exactly the feed's measured height, so plain paging gives the
          // Inshorts feel: one flick = one story, never half a card. (snapToInterval +
          // disableIntervalMomentum on top of paging made medium swipes snap back.)
          pagingEnabled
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
              tintColor={Colors.accentText}
              colors={[Colors.accentText]}
              progressBackgroundColor={Colors.surfaceRaised}
            />
          }
          ListEmptyComponent={
            <View testID="feed-empty" style={[styles.empty, { height: cardHeight }]}>
              <Text style={styles.emptyEmoji}>{activeCategory === 'deep' ? '📖' : '😶'}</Text>
              <Text style={styles.emptyText}>
                {activeCategory === 'deep' ? 'विस्तार से लेख दिन में कुछ बार आते हैं। थोड़ी देर बाद देखें।' : 'कोई समाचार नहीं मिला'}
              </Text>
            </View>
          }
        />
      )}
      </View>
    </View>
  );
}

function ErrorView({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <View testID="feed-error" style={styles.errorContainer}>
      <Text style={styles.errorEmoji}>📡</Text>
      <Text style={styles.errorText}>{error}</Text>
      <Pressable
        testID="retry-btn"
        onPress={onRetry}
        accessibilityRole="button"
        style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.retryText}>पुनः प्रयास करें</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  feed: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    height: APP_HEADER_HEIGHT,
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
    fontSize: 22,
    fontWeight: '800',
    color: Colors.accentText,
  },
  newCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: Colors.newBadge,
  },
  newCountText: {
    color: Colors.onDark,
    fontSize: 13,
    fontWeight: '700',
  },

  offlineBanner: {
    minHeight: MIN_TAP,
    justifyContent: 'center',
    backgroundColor: Colors.offlineBg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  offlineText: {
    color: Colors.offlineText,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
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
    color: Colors.textSecondary,
    fontSize: 18,
    lineHeight: 28,
    textAlign: 'center',
    paddingHorizontal: 32,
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
    fontSize: 17,
    textAlign: 'center',
    lineHeight: 27,
  },
  retryBtn: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: 28,
    borderRadius: 26,
    backgroundColor: Colors.accentStrong,
    marginTop: 8,
  },
  retryText: {
    color: Colors.onDark,
    fontWeight: '700',
    fontSize: 17,
  },
});
