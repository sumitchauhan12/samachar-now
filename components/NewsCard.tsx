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
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { NewsArticle } from '../types/news';
import { getCategoryById } from '../constants/categories';
import { getSourceCredibility, formatCredibilityBadge } from '../constants/sourceRatings';
import { timeAgoHindi } from '../services/newsService';
import { useNewsStore } from '../store/newsStore';

const { width: W } = Dimensions.get('window');

const CATEGORY_EMOJI: Record<string, string> = {
  all: '📰', india: '🇮🇳', world: '🌍', sports: '🏆',
  entertainment: '🎬', tech: '💻', business: '📈', health: '❤️',
  uttarakhand: '🏔️',
};

const CARD_BG: Record<string, string> = {
  all: '#100800', india: '#100800', world: '#00090F',
  sports: '#000F05', entertainment: '#0A0010', tech: '#000F0F',
  business: '#0F0C00', health: '#0F0000',
  uttarakhand: '#001A10',
};

// Font size scales: headline size, headline lineHeight, summary size, summary lineHeight
const FONT_SIZES = {
  normal: { hl: 26, hlLh: 38, sm: 19, smLh: 33 },
  large:  { hl: 29, hlLh: 42, sm: 22, smLh: 37 },
  xlarge: { hl: 32, hlLh: 46, sm: 25, smLh: 41 },
};


interface Props {
  article: NewsArticle;
  index: number;
  total: number;
}

function sourceDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url.slice(0, 40); }
}

export default function NewsCard({ article, index, total }: Props) {
  const { toggleBookmark, fontScale, setFontScale } = useNewsStore();
  const cat = getCategoryById(article.category);
  const fs = FONT_SIZES[fontScale];
  const isNew = article.isNew ?? false;

  const displayTitle   = article.titleHindi   || article.title;
  const displaySummary = article.summaryHindi  || article.description;

  const handleSource = useCallback(() => {
    if (article.url) Linking.openURL(article.url);
  }, [article.url]);

  const handleBookmark = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleBookmark(article);
  }, [article, toggleBookmark]);

  const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';
  const shareText = `*${displayTitle}*\n\n📰 समाचारग्राम पर पढ़ें:\n${PLAY_STORE_URL}`;

  const handleShare = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Share.share({ message: shareText, title: displayTitle });
  }, [shareText, displayTitle]);

  const handleWhatsApp = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const url = `whatsapp://send?text=${encodeURIComponent(shareText)}`;
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      Linking.openURL(url);
    } else {
      Share.share({ message: shareText, title: displayTitle });
    }
  }, [shareText, displayTitle]);

  const shrinkFont = useCallback(() => {
    if (fontScale === 'xlarge') setFontScale('large');
    else if (fontScale === 'large') setFontScale('normal');
  }, [fontScale, setFontScale]);

  const growFont = useCallback(() => {
    if (fontScale === 'normal') setFontScale('large');
    else if (fontScale === 'large') setFontScale('xlarge');
  }, [fontScale, setFontScale]);

  return (
    <View style={[styles.card, { backgroundColor: CARD_BG[article.category] ?? '#100800' }]}>

      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <Text style={styles.emoji}>{CATEGORY_EMOJI[article.category] ?? '📰'}</Text>
          <View style={[styles.categoryChip, { backgroundColor: cat.color + '22', borderColor: cat.color + '55' }]}>
            <Text style={[styles.categoryText, { color: cat.color }]}>{cat.nameHindi}</Text>
          </View>
          {isNew && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>नया</Text>
            </View>
          )}
        </View>

        {/* Font size controls + counter */}
        <View style={styles.topRight}>
          <TouchableOpacity
            onPress={shrinkFont}
            style={[styles.fontBtn, fontScale === 'normal' && styles.fontBtnDisabled]}
            disabled={fontScale === 'normal'}
            activeOpacity={0.6}
          >
            <Text style={[styles.fontBtnText, fontScale === 'normal' && styles.fontBtnTextDisabled]}>A−</Text>
          </TouchableOpacity>

          <Text style={styles.counter}>{index + 1}/{total}</Text>

          <TouchableOpacity
            onPress={growFont}
            style={[styles.fontBtn, fontScale === 'xlarge' && styles.fontBtnDisabled]}
            disabled={fontScale === 'xlarge'}
            activeOpacity={0.6}
          >
            <Text style={[styles.fontBtnTextLg, fontScale === 'xlarge' && styles.fontBtnTextDisabled]}>A+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Text body ── */}
      <View style={styles.body}>
        {/* Source + credibility + time */}
        <TouchableOpacity onPress={handleSource} activeOpacity={0.7} style={styles.metaRow}>
          <Text style={styles.sourceLabel}>📰 स्रोत:</Text>
          <Text style={[styles.sourceText, { color: cat.color }]} numberOfLines={1}>
            {' ' + article.source}
          </Text>
          <Text style={[styles.credibilityBadge, { color: cat.color }]}>
            {' ' + formatCredibilityBadge(getSourceCredibility(article.source).credibility)}
          </Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.timeText}>{timeAgoHindi(article.publishedAt)}</Text>
          <Text style={[styles.sourceArrow, { color: cat.color }]}>  ↗</Text>
        </TouchableOpacity>

        {/* Headline */}
        <Text style={[styles.headline, { fontSize: fs.hl, lineHeight: fs.hlLh }]}>
          {displayTitle}
        </Text>

        {/* Accent divider */}
        <View style={[styles.divider, { backgroundColor: cat.color }]} />

        {/* Summary */}
        {article.summaryLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={cat.color} size="small" />
            <Text style={styles.loadingText}>  हिंदी सारांश तैयार हो रहा है…</Text>
          </View>
        ) : (
          <Text style={[styles.summary, { fontSize: fs.sm, lineHeight: fs.smLh }]}>
            {displaySummary}
          </Text>
        )}
      </View>

      {/* ── Read full article link ── */}
      <TouchableOpacity
        onPress={handleSource}
        style={[styles.readFullRow, { borderTopColor: cat.color + '44' }]}
        activeOpacity={0.75}
      >
        <Text style={styles.readFullLabel}>पूरी खबर पढ़ें  →  </Text>
        <Text style={[styles.readFullDomain, { color: cat.color }]} numberOfLines={1}>
          {sourceDomain(article.url)}
        </Text>
      </TouchableOpacity>

      {/* ── Action bar ── */}
      <View style={[styles.actionBar, { borderTopColor: cat.color + '22' }]}>
        <TouchableOpacity onPress={handleBookmark} style={styles.iconBtn} activeOpacity={0.7}>
          <Text style={[styles.iconLabel, article.isBookmarked && { color: cat.color }]}>
            {article.isBookmarked ? '★' : '☆'}
          </Text>
          <Text style={styles.iconCaption}>सहेजें</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleWhatsApp} style={styles.iconBtn} activeOpacity={0.7}>
          <MaterialCommunityIcons name="whatsapp" size={22} color="#25D366" />
          <Text style={styles.iconCaption}>व्हाट्सएप</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleShare} style={styles.iconBtn} activeOpacity={0.7}>
          <Text style={styles.iconLabel}>⇧</Text>
          <Text style={styles.iconCaption}>शेयर</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    width: W,
    flexDirection: 'column',
  },

  // Top bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emoji: { fontSize: 18 },
  categoryChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  // Top right: A− counter A+
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  counter: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    minWidth: 36,
    textAlign: 'center',
  },
  fontBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  fontBtnDisabled: {
    opacity: 0.3,
  },
  fontBtnText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  fontBtnTextLg: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  fontBtnTextDisabled: {
    color: Colors.textMuted,
  },

  newBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
    backgroundColor: '#D97706',
  },
  newBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  // Body
  body: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 2,
    overflow: 'hidden',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  sourceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    marginRight: 2,
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '700',
    maxWidth: W * 0.45,
  },
  credibilityBadge: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 2,
  },
  sourceArrow: { fontSize: 11, fontWeight: '700' },
  metaDot: {
    color: Colors.textMuted,
    marginHorizontal: 5,
    fontSize: 13,
  },
  timeText: { color: Colors.textMuted, fontSize: 12 },

  headline: {
    color: Colors.text,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  divider: {
    height: 2,
    width: 32,
    borderRadius: 2,
    marginBottom: 14,
  },

  summary: {
    color: '#D8D8E2',
    fontWeight: '400',
    letterSpacing: 0.15,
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

  // Read full article strip
  readFullRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  readFullLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  readFullDomain: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
    textDecorationLine: 'underline',
  },

  // Action bar
  actionBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  iconLabel: {
    fontSize: 18,
    color: Colors.textSecondary,
  },
  iconCaption: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 1,
    fontWeight: '500',
  },
});
