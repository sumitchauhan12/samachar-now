import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Linking, Share, Image, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { NewsArticle } from '../types/news';
import { getCategoryById } from '../constants/categories';
import { timeAgoHindi } from '../services/newsService';
import { useNewsStore } from '../store/newsStore';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';

// headline size / lineHeight, summary size / lineHeight
const FONT_SIZES = {
  normal: { hl: 21, hlLh: 31, sm: 17, smLh: 28 },
  large:  { hl: 23, hlLh: 34, sm: 19, smLh: 31 },
  xlarge: { hl: 25, hlLh: 37, sm: 21, smLh: 34 },
};

interface Props {
  article: NewsArticle;
  index: number;
  total: number;
}

function sourceDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return ''; }
}

const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

export default function NewsCard({ article, index, total }: Props) {
  const { toggleBookmark, fontScale, setFontScale, report } = useNewsStore();
  const cat = getCategoryById(article.category);
  const fs = FONT_SIZES[fontScale];
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = !!article.imageUrl && !imageFailed;

  const shareText =
    `*${article.titleHindi}*\n\n${article.summaryHindi}\n\n` +
    `स्रोत: ${article.source}\n${article.url}\n\n📰 समाचारग्राम ऐप: ${PLAY_STORE_URL}`;

  const openSource = useCallback(() => {
    if (article.url) Linking.openURL(article.url).catch(() => {});
  }, [article.url]);

  const onBookmark = useCallback(() => {
    tap();
    toggleBookmark(article);
  }, [article, toggleBookmark]);

  const onShare = useCallback(() => {
    tap();
    Share.share({ message: shareText, title: article.titleHindi }).catch(() => {});
  }, [shareText, article.titleHindi]);

  const onWhatsApp = useCallback(async () => {
    tap();
    const url = `whatsapp://send?text=${encodeURIComponent(shareText)}`;
    try {
      if (await Linking.canOpenURL(url)) return void Linking.openURL(url);
    } catch {}
    Share.share({ message: shareText, title: article.titleHindi }).catch(() => {});
  }, [shareText, article.titleHindi]);

  const onReport = useCallback(() => {
    const send = async (reason: 'wrong_info' | 'offensive') => {
      await report(article, reason);
      Alert.alert('धन्यवाद', 'आपकी रिपोर्ट मिल गई है। यह खबर अब आपको नहीं दिखेगी और हम इसकी जांच करेंगे।');
    };
    Alert.alert(
      'इस सारांश में क्या गलत है?',
      'यह सारांश AI की मदद से बनाया गया है। गलती बताने से हमें इसे सुधारने में मदद मिलती है।',
      [
        { text: 'गलत जानकारी', onPress: () => send('wrong_info') },
        { text: 'आपत्तिजनक', onPress: () => send('offensive') },
        { text: 'रद्द करें', style: 'cancel' },
      ]
    );
  }, [article, report]);

  const shrinkFont = () => setFontScale(fontScale === 'xlarge' ? 'large' : 'normal');
  const growFont = () => setFontScale(fontScale === 'normal' ? 'large' : 'xlarge');

  return (
    <View testID={`news-card-${index}`} style={styles.card}>
      {/* ── Image header ── */}
      <View style={[styles.imageBox, { backgroundColor: cat.color + '22' }]}>
        {showImage ? (
          <Image
            source={{ uri: article.imageUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Text style={styles.placeholderEmoji}>{cat.emoji}</Text>
        )}
        <View style={styles.imageShade} />

        <View style={styles.overlayTop}>
          <View style={styles.overlayLeft}>
            <View style={[styles.categoryChip, { backgroundColor: cat.color }]}>
              <Text style={styles.categoryText}>{cat.nameHindi}</Text>
            </View>
            {article.isNew && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>नया</Text>
              </View>
            )}
          </View>
          <View style={styles.overlayRight}>
            <TouchableOpacity
              testID={`font-shrink-${index}`}
              onPress={shrinkFont}
              disabled={fontScale === 'normal'}
              style={[styles.fontBtn, fontScale === 'normal' && styles.disabled]}
              accessibilityLabel="अक्षर छोटे करें"
            >
              <Text style={styles.fontBtnText}>A−</Text>
            </TouchableOpacity>
            <Text testID={`card-counter-${index}`} style={styles.counter}>{index + 1}/{total}</Text>
            <TouchableOpacity
              testID={`font-grow-${index}`}
              onPress={growFont}
              disabled={fontScale === 'xlarge'}
              style={[styles.fontBtn, fontScale === 'xlarge' && styles.disabled]}
              accessibilityLabel="अक्षर बड़े करें"
            >
              <Text style={styles.fontBtnText}>A+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ── Text ── */}
      <View style={styles.body}>
        <Text testID={`headline-${index}`} style={[styles.headline, { fontSize: fs.hl, lineHeight: fs.hlLh }]}>
          {article.titleHindi}
        </Text>
        <Text style={[styles.summary, { fontSize: fs.sm, lineHeight: fs.smLh }]}>
          {article.summaryHindi}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.aiTag}>
            <Text style={styles.aiTagText}>AI सारांश</Text>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            स्रोत: <Text style={{ color: cat.color, fontWeight: '700' }}>{article.source}</Text>
            {'  ·  '}{timeAgoHindi(article.publishedAt)}
          </Text>
        </View>
      </View>

      {/* ── Read the original ── */}
      <TouchableOpacity
        testID={`read-full-${index}`}
        onPress={openSource}
        style={[styles.readFull, { borderTopColor: cat.color + '55' }]}
        activeOpacity={0.75}
      >
        <Text style={styles.readFullLabel}>पूरी खबर पढ़ें  →  </Text>
        <Text style={[styles.readFullDomain, { color: cat.color }]} numberOfLines={1}>
          {sourceDomain(article.url)}
        </Text>
      </TouchableOpacity>

      {/* ── Actions ── */}
      <View style={styles.actionBar}>
        <Action testID={`bookmark-btn-${index}`} onPress={onBookmark} label="सहेजें">
          <MaterialCommunityIcons
            name={article.isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={21}
            color={article.isBookmarked ? cat.color : Colors.textSecondary}
          />
        </Action>
        <Action testID={`whatsapp-btn-${index}`} onPress={onWhatsApp} label="व्हाट्सएप">
          <MaterialCommunityIcons name="whatsapp" size={21} color="#25D366" />
        </Action>
        <Action testID={`share-btn-${index}`} onPress={onShare} label="शेयर">
          <MaterialCommunityIcons name="share-variant-outline" size={20} color={Colors.textSecondary} />
        </Action>
        <Action testID={`report-btn-${index}`} onPress={onReport} label="रिपोर्ट">
          <MaterialCommunityIcons name="flag-outline" size={20} color={Colors.textSecondary} />
        </Action>
      </View>
    </View>
  );
}

function Action({
  testID, onPress, label, children,
}: { testID: string; onPress: () => void; label: string; children: React.ReactNode }) {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      style={styles.iconBtn}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {children}
      <Text style={styles.iconCaption}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: Colors.background },

  imageBox: { height: '34%', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  placeholderEmoji: { fontSize: 64, opacity: 0.6 },
  imageShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.18)' },
  overlayTop: {
    position: 'absolute', top: 10, left: 12, right: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  overlayLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  overlayRight: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 14, paddingHorizontal: 4, paddingVertical: 2,
  },
  categoryChip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  categoryText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  newBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, backgroundColor: '#D97706' },
  newBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  fontBtn: { paddingHorizontal: 7, paddingVertical: 3 },
  fontBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.35 },
  counter: { color: '#ddd', fontSize: 11, minWidth: 34, textAlign: 'center' },

  body: { flex: 1, paddingHorizontal: 18, paddingTop: 14, overflow: 'hidden' },
  headline: { color: Colors.text, fontWeight: '800', marginBottom: 10 },
  summary: { color: '#D8D8E2', fontWeight: '400' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  aiTag: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: 6,
    paddingHorizontal: 6, paddingVertical: 1,
  },
  aiTagText: { color: Colors.textMuted, fontSize: 10, fontWeight: '700' },
  meta: { flex: 1, color: Colors.textMuted, fontSize: 12 },

  readFull: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 18, paddingVertical: 10,
    borderTopWidth: 1, backgroundColor: Colors.surface,
  },
  readFullLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  readFullDomain: { fontSize: 13, fontWeight: '700', flexShrink: 1, textDecorationLine: 'underline' },

  actionBar: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface,
  },
  iconBtn: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 4 },
  iconCaption: { fontSize: 10, color: Colors.textMuted, marginTop: 2, fontWeight: '500' },
});
