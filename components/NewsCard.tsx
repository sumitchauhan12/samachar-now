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
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { NewsArticle } from '../types/news';
import { getCategoryById } from '../constants/categories';
import { timeAgoHindi } from '../services/newsService';
import { useNewsStore } from '../store/newsStore';

const { width: W, height: H } = Dimensions.get('window');

const CATEGORY_EMOJI: Record<string, string> = {
  all: '📰', india: '🇮🇳', world: '🌍', sports: '🏆',
  entertainment: '🎬', tech: '💻', business: '📈', health: '❤️',
};

// Rich gradient colours per category (dark → slightly lighter)
const CATEGORY_BG: Record<string, string> = {
  all: '#1C0900',
  india: '#1C0900',
  world: '#00111C',
  sports: '#001C0A',
  entertainment: '#130019',
  tech: '#001C1C',
  business: '#1C1400',
  health: '#1C0000',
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
  const hasImage = !!article.imageUrl && !imgError;
  const bg = CATEGORY_BG[article.category] ?? CATEGORY_BG.all;

  const displayTitle = article.titleHindi || article.title;
  const displaySummary = article.summaryHindi || article.description;

  const handleSource = useCallback(() => {
    if (article.url) Linking.openURL(article.url);
  }, [article.url]);

  const handleReadMore = useCallback(() => {
    if (article.url) Linking.openURL(article.url);
  }, [article.url]);

  const handleBookmark = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(article);
  }, [article, toggleBookmark]);

  const handleShare = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Share.share({
      message: `${displayTitle}\n\n${displaySummary.slice(0, 280)}\n\nस्रोत: ${article.source}\n${article.url}`,
      title: displayTitle,
    });
  }, [article, displayTitle, displaySummary]);

  return (
    <View style={[styles.card, { backgroundColor: bg }]}>

      {/* ── Top bar: category chip + counter ── */}
      <View style={styles.topBar}>
        <View style={[styles.categoryChip, { backgroundColor: cat.color }]}>
          <Text style={styles.categoryText}>{cat.nameHindi}</Text>
        </View>
        <View style={styles.counterChip}>
          <Text style={styles.counterText}>{index + 1} / {total}</Text>
        </View>
      </View>

      {/* ── Image (only when available) ── */}
      {hasImage && (
        <View style={styles.imageContainer}>
          {imgLoading && (
            <View style={[styles.imageLoader, { backgroundColor: bg }]}>
              <ActivityIndicator color={cat.color} />
            </View>
          )}
          <Image
            source={{ uri: article.imageUrl! }}
            style={styles.image}
            resizeMode="cover"
            onLoadEnd={() => setImgLoading(false)}
            onError={() => { setImgError(true); setImgLoading(false); }}
          />
          <View style={styles.imageOverlay} />
        </View>
      )}

      {/* ── No image: decorative emoji block ── */}
      {!hasImage && (
        <View style={styles.emojiBlock}>
          <Text style={styles.emojiIcon}>{CATEGORY_EMOJI[article.category] ?? '📰'}</Text>
        </View>
      )}

      {/* ── Content ── */}
      <View style={[styles.content, !hasImage && styles.contentExpanded]}>

        {/* Source (clickable → opens article) + time */}
        <TouchableOpacity onPress={handleSource} style={styles.metaRow} activeOpacity={0.7}>
          <Text style={[styles.sourceLink, { color: cat.color }]} numberOfLines={1}>
            {article.source}
          </Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.timeText}>{timeAgoHindi(article.publishedAt)}</Text>
          <Text style={[styles.sourceLinkArrow, { color: cat.color }]}>  ↗</Text>
        </TouchableOpacity>

        {/* Headline */}
        <Text style={styles.headline} numberOfLines={hasImage ? 3 : 4}>
          {displayTitle}
        </Text>

        {/* Accent divider */}
        <View style={[styles.divider, { backgroundColor: cat.color }]} />

        {/* 60-word Hindi summary */}
        <View style={styles.summaryContainer}>
          {article.summaryLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={cat.color} size="small" />
              <Text style={styles.loadingText}>  सारांश तैयार हो रहा है...</Text>
            </View>
          ) : (
            <Text style={[styles.summary, !hasImage && styles.summaryLarger]}>
              {displaySummary}
            </Text>
          )}
        </View>
      </View>

      {/* ── Action bar ── */}
      <View style={styles.actionBar}>
        <TouchableOpacity onPress={handleReadMore} style={styles.readMoreBtn} activeOpacity={0.75}>
          <Text style={[styles.readMoreText, { color: cat.color }]}>पूरी खबर पढ़ें  ›</Text>
        </TouchableOpacity>

        <View style={styles.actions}>
          {/* Bookmark */}
          <TouchableOpacity onPress={handleBookmark} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={styles.iconLabel}>
              {article.isBookmarked ? '🔖' : '🔖'}
            </Text>
            {article.isBookmarked && (
              <View style={[styles.activeDot, { backgroundColor: cat.color }]} />
            )}
          </TouchableOpacity>

          {/* Share */}
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={styles.iconLabel}>↗</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Swipe handle */}
      <View style={styles.swipeHandle}>
        <View style={styles.swipeBar} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: W,
    height: H,
    flexDirection: 'column',
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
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
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  counterText: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },

  // Image (only rendered when hasImage=true)
  imageContainer: {
    width: W,
    height: H * 0.36,
    position: 'relative',
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  imageLoader: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // No-image emoji block
  emojiBlock: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emojiIcon: {
    fontSize: 48,
    opacity: 0.6,
  },

  // Content
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
  },
  contentExpanded: {
    paddingTop: 4,
  },

  // Source row (clickable)
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    flexShrink: 1,
  },
  sourceLink: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: W * 0.5,
  },
  sourceLinkArrow: {
    fontSize: 11,
    fontWeight: '700',
  },
  dot: {
    color: Colors.textMuted,
    marginHorizontal: 6,
    fontSize: 12,
  },
  timeText: {
    color: Colors.textMuted,
    fontSize: 12,
  },

  // Headline
  headline: {
    color: Colors.text,
    fontSize: 21,
    fontWeight: '800',
    lineHeight: 30,
    letterSpacing: -0.3,
  },

  divider: {
    height: 2,
    width: 36,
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
  },
  summaryLarger: {
    fontSize: 16,
    lineHeight: 26,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  loadingText: {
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
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  readMoreBtn: {
    paddingVertical: 8,
  },
  readMoreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconLabel: {
    fontSize: 19,
    color: Colors.textSecondary,
  },
  activeDot: {
    position: 'absolute',
    bottom: 7,
    width: 4,
    height: 4,
    borderRadius: 2,
  },

  // Swipe handle
  swipeHandle: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  swipeBar: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
});
