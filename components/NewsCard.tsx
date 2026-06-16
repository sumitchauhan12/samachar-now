import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Linking,
  Share,
  ActivityIndicator,
  ScrollView,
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

const CARD_BG: Record<string, string> = {
  all: '#100800', india: '#100800', world: '#00090F',
  sports: '#000F05', entertainment: '#0A0010', tech: '#000F0F',
  business: '#0F0C00', health: '#0F0000',
};

interface Props {
  article: NewsArticle;
  index: number;
  total: number;
}

export default function NewsCard({ article, index, total }: Props) {
  const { toggleBookmark } = useNewsStore();
  const cat = getCategoryById(article.category);

  const displayTitle   = article.titleHindi   || article.title;
  const displaySummary = article.summaryHindi  || article.description;

  const handleSource = useCallback(() => {
    if (article.url) Linking.openURL(article.url);
  }, [article.url]);

  const handleBookmark = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(article);
  }, [article, toggleBookmark]);

  const handleShare = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Share.share({
      message: `${displayTitle}\n\n${displaySummary}\n\nस्रोत: ${article.source}\n${article.url}`,
      title: displayTitle,
    });
  }, [article, displayTitle, displaySummary]);

  return (
    <View style={[styles.card, { backgroundColor: CARD_BG[article.category] ?? '#100800' }]}>

      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <Text style={styles.emoji}>{CATEGORY_EMOJI[article.category] ?? '📰'}</Text>
          <View style={[styles.categoryChip, { backgroundColor: cat.color + '22', borderColor: cat.color + '55' }]}>
            <Text style={[styles.categoryText, { color: cat.color }]}>{cat.nameHindi}</Text>
          </View>
        </View>
        <Text style={styles.counter}>{index + 1} / {total}</Text>
      </View>

      {/* ── Scrollable content ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Source row — clickable */}
        <TouchableOpacity onPress={handleSource} style={styles.metaRow} activeOpacity={0.7}>
          <Text style={[styles.sourceText, { color: cat.color }]} numberOfLines={1}>
            {article.source}
          </Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.timeText}>{timeAgoHindi(article.publishedAt)}</Text>
          <Text style={[styles.sourceArrow, { color: cat.color }]}> ↗</Text>
        </TouchableOpacity>

        {/* Headline */}
        <Text style={styles.headline}>{displayTitle}</Text>

        {/* Accent line */}
        <View style={[styles.divider, { backgroundColor: cat.color }]} />

        {/* Summary */}
        {article.summaryLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={cat.color} size="small" />
            <Text style={styles.loadingText}>  हिंदी सारांश तैयार हो रहा है…</Text>
          </View>
        ) : (
          <Text style={styles.summary}>{displaySummary}</Text>
        )}
      </ScrollView>

      {/* ── Action bar ── */}
      <View style={[styles.actionBar, { borderTopColor: cat.color + '33' }]}>
        <TouchableOpacity onPress={handleSource} style={styles.readMoreBtn} activeOpacity={0.75}>
          <Text style={[styles.readMoreText, { color: cat.color }]}>पूरी खबर पढ़ें  ›</Text>
        </TouchableOpacity>

        <View style={styles.actions}>
          <TouchableOpacity onPress={handleBookmark} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={[styles.iconLabel, article.isBookmarked && { color: cat.color }]}>
              {article.isBookmarked ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.iconBtn} activeOpacity={0.7}>
            <Text style={styles.iconLabel}>↗</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Swipe handle */}
      <View style={styles.swipeHandle}>
        <View style={[styles.swipeBar, { backgroundColor: cat.color + '44' }]} />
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
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emoji: {
    fontSize: 20,
  },
  categoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  counter: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },

  // Scrollable area
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
  },

  // Source row
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: W * 0.55,
  },
  sourceArrow: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaDot: {
    color: Colors.textMuted,
    marginHorizontal: 6,
    fontSize: 13,
  },
  timeText: {
    color: Colors.textMuted,
    fontSize: 12,
  },

  // Headline
  headline: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 32,
    letterSpacing: -0.4,
    marginBottom: 14,
  },

  // Divider
  divider: {
    height: 2,
    width: 32,
    borderRadius: 2,
    marginBottom: 16,
  },

  // Summary
  summary: {
    color: '#C8C8D0',
    fontSize: 16,
    lineHeight: 28,
    fontWeight: '400',
    letterSpacing: 0.1,
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  loadingText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontStyle: 'italic',
  },

  // Action bar
  actionBar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderTopWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  readMoreBtn: {
    paddingVertical: 10,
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
  },
  iconLabel: {
    fontSize: 20,
    color: Colors.textSecondary,
  },

  swipeHandle: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeBar: {
    width: 36,
    height: 3,
    borderRadius: 2,
  },
});
