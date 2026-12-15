import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Linking, Share, Image, Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../constants/colors';
import { CARD_FONT, CARD_MAX_FONT_MULTIPLIER, MIN_TAP } from '../constants/theme';
import { NewsArticle } from '../types/news';
import { getCategoryById } from '../constants/categories';
import { timeAgoHindi } from '../services/newsService';
import { useNewsStore } from '../store/newsStore';
import { useRouter } from 'expo-router';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';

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
  const fs = CARD_FONT[fontScale];
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = !!article.imageUrl && !imageFailed;
  const router = useRouter();
  const isDeep = article.kind === 'deep';
  const sourceCount = article.sourceCount ?? 1;
  const verified = sourceCount >= 2;

  const shareText = isDeep
    ? `📖 *${article.titleHindi}*\n\n${article.summaryHindi}\n\nपूरा विश्लेषण पढ़ें समाचारग्राम ऐप में: ${PLAY_STORE_URL}`
    : `*${article.titleHindi}*\n\n${article.summaryHindi}\n\n` +
      `स्रोत: ${article.source}${verified ? ` (+${sourceCount - 1} और प्रकाशकों ने पुष्टि की)` : ''}\n${article.url}\n\n📰 समाचारग्राम ऐप: ${PLAY_STORE_URL}`;

  const openSource = useCallback(() => {
    if (isDeep) return void router.push({ pathname: '/deep', params: { id: article.id } });
    if (article.url) Linking.openURL(article.url).catch(() => {});
  }, [article.url, article.id, isDeep, router]);

  const showSources = useCallback(() => {
    const list = (article.sources ?? []).map((s) => `✓ ${s.source}`).join('\n');
    Alert.alert(
      `${sourceCount} प्रकाशकों ने यह खबर दी है`,
      `${list}\n\nएक से ज़्यादा स्वतंत्र प्रकाशकों की रिपोर्ट होने से खबर की पुष्टि होती है। "पूरी खबर पढ़ें" से मूल लेख खोलें।`,
      [{ text: 'ठीक है' }],
    );
  }, [article.sources, sourceCount]);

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

  const M = CARD_MAX_FONT_MULTIPLIER;

  return (
    <View testID={`news-card-${index}`} style={styles.card}>
      {/* ── Image header: shrinks first (down to 0) when the text needs the room ── */}
      <View style={[styles.imageBox, { backgroundColor: cat.color + '1A' }]}>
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
          <View style={[styles.categoryChip, { backgroundColor: cat.color }]}>
            <Text style={styles.categoryText} maxFontSizeMultiplier={M}>{isDeep ? `📖 विस्तार से · ${cat.nameHindi}` : cat.nameHindi}</Text>
          </View>
          {verified && !isDeep && (
            <Pressable
              testID={`verified-badge-${index}`}
              onPress={showSources}
              accessibilityRole="button"
              accessibilityLabel={`${sourceCount} प्रकाशकों ने पुष्टि की`}
              style={styles.verifiedBadge}
            >
              <MaterialCommunityIcons name="check-decagram" size={16} color={Colors.onDark} />
              <Text style={styles.verifiedText} maxFontSizeMultiplier={M}>{sourceCount} स्रोत</Text>
            </Pressable>
          )}
          {article.isNew && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText} maxFontSizeMultiplier={M}>नया</Text>
            </View>
          )}
        </View>
      </View>

      {/* ── Text ── */}
      <View style={styles.body}>
        <Text
          testID={`headline-${index}`}
          maxFontSizeMultiplier={M}
          style={[styles.headline, { fontSize: fs.hl, lineHeight: fs.hlLh }]}
        >
          {article.titleHindi}
        </Text>
        <Text maxFontSizeMultiplier={M} style={[styles.summary, { fontSize: fs.sm, lineHeight: fs.smLh }]}>
          {article.summaryHindi}
        </Text>
      </View>

      {/* ── Meta: AI disclosure, source, time, position ── */}
      <View style={styles.metaRow}>
        <View style={styles.aiTag}>
          <Text style={styles.aiTagText} maxFontSizeMultiplier={M}>{isDeep ? 'AI विश्लेषण' : 'AI सारांश'}</Text>
        </View>
        <Text style={styles.meta} numberOfLines={1} maxFontSizeMultiplier={M}>
          स्रोत: <Text style={{ color: cat.color, fontWeight: '700' }}>{article.source}</Text>
          {'  ·  '}{timeAgoHindi(article.publishedAt)}
        </Text>
        <Text testID={`card-counter-${index}`} style={styles.counter} maxFontSizeMultiplier={M}>
          {index + 1}/{total}
        </Text>
      </View>

      {/* ── Read the original + text size ── */}
      <View style={styles.readFullRow}>
        <Pressable
          testID={`read-full-${index}`}
          onPress={openSource}
          style={({ pressed }) => [styles.readFull, pressed && styles.pressed]}
          accessibilityRole="link"
          android_ripple={{ color: Colors.pressed }}
        >
          <Text style={styles.readFullLabel} maxFontSizeMultiplier={M}>
            {isDeep ? 'पूरा विश्लेषण पढ़ें  →  ' : 'पूरी खबर पढ़ें  →  '}
          </Text>
          <Text style={styles.readFullDomain} numberOfLines={1} maxFontSizeMultiplier={M}>
            {isDeep ? `${sourceCount} स्रोतों से` : sourceDomain(article.url)}
          </Text>
        </Pressable>
        <Pressable
          testID={`font-shrink-${index}`}
          onPress={shrinkFont}
          disabled={fontScale === 'normal'}
          style={({ pressed }) => [styles.fontBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="अक्षर छोटे करें"
          accessibilityState={{ disabled: fontScale === 'normal' }}
        >
          <Text style={[styles.fontBtnText, { fontSize: 16 }, fontScale === 'normal' && styles.disabled]} maxFontSizeMultiplier={M}>A−</Text>
        </Pressable>
        <Pressable
          testID={`font-grow-${index}`}
          onPress={growFont}
          disabled={fontScale === 'xlarge'}
          style={({ pressed }) => [styles.fontBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="अक्षर बड़े करें"
          accessibilityState={{ disabled: fontScale === 'xlarge' }}
        >
          <Text style={[styles.fontBtnText, { fontSize: 20 }, fontScale === 'xlarge' && styles.disabled]} maxFontSizeMultiplier={M}>A+</Text>
        </Pressable>
      </View>

      {/* ── Actions ── */}
      <View style={styles.actionBar}>
        <Action
          testID={`bookmark-btn-${index}`}
          onPress={onBookmark}
          label={article.isBookmarked ? 'सहेजा गया' : 'सहेजें'}
          selected={article.isBookmarked}
        >
          <MaterialCommunityIcons
            name={article.isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={26}
            color={article.isBookmarked ? Colors.accentText : Colors.textSecondary}
          />
        </Action>
        <Action testID={`whatsapp-btn-${index}`} onPress={onWhatsApp} label="व्हाट्सएप">
          <MaterialCommunityIcons name="whatsapp" size={26} color={Colors.whatsapp} />
        </Action>
        <Action testID={`share-btn-${index}`} onPress={onShare} label="शेयर">
          <MaterialCommunityIcons name="share-variant-outline" size={25} color={Colors.textSecondary} />
        </Action>
        <Action testID={`report-btn-${index}`} onPress={onReport} label="रिपोर्ट">
          <MaterialCommunityIcons name="flag-outline" size={25} color={Colors.textSecondary} />
        </Action>
      </View>
    </View>
  );
}

function Action({
  testID, onPress, label, selected, children,
}: { testID: string; onPress: () => void; label: string; selected?: boolean; children: React.ReactNode }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      android_ripple={{ color: Colors.pressed, borderless: false }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      {children}
      <Text
        style={[styles.iconCaption, selected && { color: Colors.accentText }]}
        numberOfLines={1}
        maxFontSizeMultiplier={CARD_MAX_FONT_MULTIPLIER}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: Colors.card, overflow: 'hidden' },

  // flexBasis 30% of the card; flexShrink lets it give way (to 0) before any
  // text is clipped on small phones / large font sizes.
  imageBox: {
    flexBasis: '30%', flexGrow: 0, flexShrink: 1, minHeight: 0,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  placeholderEmoji: { fontSize: 56, opacity: 0.7 },
  imageShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: Colors.imageShade },
  overlayTop: {
    position: 'absolute', top: 10, left: 12, right: 12,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  categoryChip: {
    height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.chipRing,
  },
  categoryText: { color: Colors.onDark, fontSize: 14, fontWeight: '700' },
  verifiedBadge: {
    height: 30, paddingHorizontal: 10, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.success, borderWidth: 1, borderColor: Colors.chipRing,
  },
  verifiedText: { color: Colors.onDark, fontSize: 13, fontWeight: '700' },
  newBadge: {
    height: 30, paddingHorizontal: 10, borderRadius: 15, justifyContent: 'center',
    backgroundColor: Colors.newBadge, borderWidth: 1, borderColor: Colors.chipRing,
  },
  newBadgeText: { color: Colors.onDark, fontSize: 13, fontWeight: '700' },

  // Text block keeps its natural height; it only shrinks (clips) once the image is gone.
  body: {
    flexGrow: 1, flexShrink: 0.001, flexBasis: 'auto',
    paddingHorizontal: 18, paddingTop: 14, paddingBottom: 4, overflow: 'hidden',
  },
  headline: { color: Colors.text, fontWeight: '700', marginBottom: 10 },
  summary: { color: Colors.text, fontWeight: '400' },

  metaRow: {
    flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 18, paddingTop: 6, paddingBottom: 8,
  },
  aiTag: {
    borderWidth: 1, borderColor: Colors.borderStrong, borderRadius: 6,
    paddingHorizontal: 6, paddingVertical: 1,
  },
  aiTagText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  meta: { flex: 1, color: Colors.textMuted, fontSize: 14 },
  counter: { color: Colors.textMuted, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },

  readFullRow: {
    flexShrink: 0, flexDirection: 'row', alignItems: 'stretch', minHeight: 52,
    borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface,
  },
  readFull: {
    flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP,
    paddingLeft: 18, paddingRight: 8,
  },
  readFullLabel: { color: Colors.accentText, fontSize: 16, fontWeight: '700' },
  readFullDomain: { color: Colors.textMuted, fontSize: 14, flexShrink: 1 },
  fontBtn: {
    width: 52, minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center',
    borderLeftWidth: 1, borderLeftColor: Colors.border,
  },
  fontBtnText: { color: Colors.text, fontWeight: '700' },
  disabled: { opacity: 0.35 },

  actionBar: {
    flexShrink: 0, height: 60, flexDirection: 'row', alignItems: 'stretch',
    borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.surface,
  },
  iconBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: MIN_TAP, paddingVertical: 4 },
  iconCaption: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary, marginTop: 1, fontWeight: '600' },
  pressed: { backgroundColor: Colors.pressed },
});
