import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Linking,
  Share,
  ActivityIndicator,
  Image,
  Pressable,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { NewsArticle } from '../types/news';
import { getCategoryById } from '../constants/categories';
import { timeAgoHindi } from '../services/newsService';
import { useNewsStore } from '../store/newsStore';

const { width: W, height: H } = Dimensions.get('window');

// Category gradient backgrounds (used when no image)
const CATEGORY_BG: Record<string, [string, string]> = {
  all: ['#1A0A00', '#331500'],
  india: ['#1A0A00', '#331500'],
  world: ['#000D1A', '#001A33'],
  sports: ['#001A0D', '#00331A'],
  entertainment: ['#12001A', '#240033'],
  tech: ['#001A1A', '#003333'],
  business: ['#1A1200', '#332400'],
  health: ['#1A0000', '#330000'],
};

interface Props {
  article: NewsArticle;
  index: number;
  total: number;
}

export default function NewsCard({ article, index, total }: Props) {
  const { toggleBookmark } = useNewsStore();
  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(true);

  const cat = getCategoryById(article.category);
  const bg = CATEGORY_BG[article.category] ?? CATEGORY_BG.all;
  const hasImage = !!article.imageUrl && !imgError;

  const handleBookmark = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(article);
  }, [article, toggleBookmark]);

  const handleShare = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Share.share({
      message: `${article.titleHindi || article.title}\n\n${article.summaryHindi || article.description.slice(0, 200)}\n\n${article.url}\n\nसमाचार नाउ ऐप से`,
      title: article.titleHindi || article.title,
    });
  }, [article]);

  const handleReadMore = useCallback(async () => {
    if (article.url) Linking.openURL(article.url);
  }, [article.url]);

  const displayTitle = article.titleHindi || article.title;
  const displaySummary = article.summaryHindi || article.description;

  return (
    <View style={[styles.card, { backgroundColor: bg[0] }]}>
      {/* ── Image / Gradient Top Section ── */}
      <View style={styles.imageContainer}>
        {hasImage ? (
          <>
            {imgLoading && (
              <View style={[styles.imagePlaceholder, { backgroundColor: bg[1] }]}>
                <ActivityIndicator color={cat.color} size="small" />
              </View>
            )}
            <Image
              source={{ uri: article.imageUrl! }}
              style={styles.image}
              onLoadEnd={() => setImgLoading(false)}
              onError={() => { setImgError(true); setImgLoading(false); }}
              resizeMode="cover"
            />
            {/* Gradient overlay for text legibility */}
            <View style={styles.imageOverlay} />
          </>
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: bg[1] }]}>
            <Text style={[styles.placeholderIcon, { color: cat.color }]}>
              {getCategoryEmoji(article.category)}
            </Text>
            <Text style={[styles.placeholderSource, { color: cat.color }]}>
              {article.source}
            </Text>
          </View>
        )}

        {/* Top bar: category + counter */}
        <View style={styles.topBar}>
          <View style={[styles.categoryChip, { backgroundColor: cat.color }]}>
            <Text style={styles.categoryText}>{cat.nameHindi}</Text>
          </View>
          <View style={styles.counterChip}>
            <Text style={styles.counterText}>{index + 1} / {total}</Text>
          </View>
        </View>

        {/* Source + time (bottom of image) */}
        <View style={styles.imageMeta}>
          <Text style={styles.sourceText} numberOfLines={1}>{article.source}</Text>
          <Text style={styles.timeText}>{timeAgoHindi(article.publishedAt)}</Text>
        </View>
      </View>

      {/* ── Content ── */}
      <View style={styles.content}>
        {/* Headline */}
        <Text style={styles.headline} numberOfLines={3}>
          {displayTitle}
        </Text>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: cat.color }]} />

        {/* 60-word Hindi summary */}
        <View style={styles.summaryContainer}>
          {article.summaryLoading ? (
            <View style={styles.summaryLoadingRow}>
              <ActivityIndicator color={cat.color} size="small" style={{ marginRight: 8 }} />
              <Text style={styles.summaryLoading}>सारांश तैयार हो रहा है...</Text>
            </View>
          ) : (
            <Text style={styles.summary}>{displaySummary}</Text>
          )}
        </View>
      </View>

      {/* ── Action Bar ── */}
      <View style={styles.actionBar}>
        {/* Read more */}
        <Pressable onPress={handleReadMore} style={styles.readMoreBtn}>
          <Text style={[styles.readMoreText, { color: cat.color }]}>पूरी खबर पढ़ें</Text>
          <Text style={[styles.readMoreArrow, { color: cat.color }]}>›</Text>
        </Pressable>

        <View style={styles.actions}>
          {/* Bookmark */}
          <TouchableOpacity onPress={handleBookmark} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={[styles.actionIcon, article.isBookmarked && { color: cat.color }]}>
              {article.isBookmarked ? '🔖' : '🔖'}
            </Text>
            <View
              style={[
                styles.iconDot,
                { backgroundColor: article.isBookmarked ? cat.color : 'transparent' },
              ]}
            />
          </TouchableOpacity>

          {/* Share */}
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={styles.actionIcon}>↗</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Swipe hint (bottom) */}
      <View style={styles.swipeHint}>
        <View style={styles.swipeBar} />
      </View>
    </View>
  );
}

function getCategoryEmoji(catId: string): string {
  const map: Record<string, string> = {
    all: '📰',
    india: '🇮🇳',
    world: '🌍',
    sports: '🏆',
    entertainment: '🎬',
    tech: '💻',
    business: '📈',
    health: '❤️',
  };
  return map[catId] ?? '📰';
}

const styles = StyleSheet.create({
  card: {
    width: W,
    height: H,
    flexDirection: 'column',
  },

  // Image area (~42% of screen)
  imageContainer: {
    width: W,
    height: H * 0.42,
    position: 'relative',
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  imagePlaceholder: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  placeholderIcon: {
    fontSize: 52,
  },
  placeholderSource: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    opacity: 0.8,
  },

  topBar: {
    position: 'absolute',
    top: 14,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  categoryText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  counterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  counterText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
  },
  imageMeta: {
    position: 'absolute',
    bottom: 10,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourceText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '600',
    maxWidth: W * 0.6,
  },
  timeText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
  },

  // Content area
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
  },
  headline: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  divider: {
    height: 2,
    width: 40,
    borderRadius: 2,
    marginVertical: 12,
  },
  summaryContainer: {
    flex: 1,
  },
  summary: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
  },
  summaryLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  summaryLoading: {
    color: Colors.textMuted,
    fontSize: 13,
    fontStyle: 'italic',
  },

  // Action bar
  actionBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  readMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  readMoreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  readMoreArrow: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: -1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  actionIcon: {
    fontSize: 20,
    color: Colors.textSecondary,
  },
  iconDot: {
    position: 'absolute',
    bottom: 6,
    width: 4,
    height: 4,
    borderRadius: 2,
  },

  swipeHint: {
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  swipeBar: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
});
