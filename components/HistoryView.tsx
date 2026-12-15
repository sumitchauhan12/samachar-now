import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, FlatList, Pressable, StyleSheet, Linking, RefreshControl, Image, Share,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { MIN_TAP } from '../constants/theme';
import { fetchHistory } from '../services/newsService';
import type { HistoryItem } from '../types/news';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';
const VIOLET = '#5B21B6';
// Wikimedia's image servers refuse Android's default downloader; identify the app politely.
const WIKI_IMAGE_HEADERS = { 'User-Agent': 'SamacharGram/1.4 (+https://sumitchauhan12.github.io/samachar-now/)' };

function HistoryImage({ uri }: { uri: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null; // never leave an empty photo box
  return (
    <Image
      source={{ uri, headers: WIKI_IMAGE_HEADERS }}
      style={styles.thumb}
      resizeMode="cover"
      onError={() => setFailed(true)}
      accessibilityIgnoresInvertColors
    />
  );
}

function todayHindi(): string {
  try {
    return new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  } catch {
    return 'आज';
  }
}

/** "आज का इतिहास": events from this date in history (Wikipedia, translated). */
export default function HistoryView() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetchHistory();
      setItems(r.items);
      if (!r.items.length) setError('आज का इतिहास अभी तैयार हो रहा है। थोड़ी देर बाद फिर देखें।');
    } catch {
      setError('इतिहास लोड नहीं हो सका। इंटरनेट कनेक्शन जांचें।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const share = (it: HistoryItem) => {
    Share.share({
      message: `📜 *आज का इतिहास — ${todayHindi()}, ${it.year}*\n\n${it.textHindi}\n\n📰 समाचारग्राम ऐप: ${PLAY_STORE_URL}`,
    }).catch(() => {});
  };

  return (
    <FlatList
      testID="history-list"
      data={items}
      keyExtractor={(it, i) => `${it.year}-${i}`}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={load} colors={[VIOLET]} tintColor={VIOLET} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>📜 आज का इतिहास</Text>
          <Text style={styles.subtitle}>{todayHindi()} को इतिहास में क्या हुआ था</Text>
        </View>
      }
      ListEmptyComponent={
        !loading ? (
          <View testID="history-empty" style={styles.empty}>
            <Text style={styles.emptyText}>{error ?? 'कुछ नहीं मिला'}</Text>
            <Pressable onPress={load} style={({ pressed }) => [styles.retry, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.retryText}>पुनः प्रयास करें</Text>
            </Pressable>
          </View>
        ) : null
      }
      ListFooterComponent={
        items.length ? (
          <Text style={styles.attribution}>
            स्रोत: विकिपीडिया (CC BY-SA 4.0)। अनुवाद AI की मदद से; हर संख्या मूल लेख से मिलाई गई है।
          </Text>
        ) : null
      }
      renderItem={({ item, index }) => (
        <View testID={`history-item-${index}`} style={styles.row}>
          <View style={styles.yearCol}>
            <View style={styles.yearChip}>
              <Text style={styles.yearText}>{item.year}</Text>
            </View>
            {index < items.length - 1 && <View style={styles.line} />}
          </View>
          <View style={styles.cardBody}>
            <Pressable
              testID={`history-open-${index}`}
              disabled={!item.wikiUrl}
              onPress={() => item.wikiUrl && Linking.openURL(item.wikiUrl).catch(() => {})}
              accessibilityRole={item.wikiUrl ? 'link' : undefined}
              accessibilityHint="विकिपीडिया पर पूरी जानकारी खोलें"
              style={({ pressed }) => [styles.cardTap, pressed && styles.pressed]}
            >
              {item.imageUrl ? <HistoryImage uri={item.imageUrl} /> : null}
              <Text style={styles.text}>{item.textHindi}</Text>
            </Pressable>
            <View style={styles.actions}>
              {item.wikiUrl ? (
                <Pressable
                  onPress={() => Linking.openURL(item.wikiUrl!).catch(() => {})}
                  style={({ pressed }) => [styles.action, pressed && styles.pressed]}
                  accessibilityRole="link"
                >
                  <MaterialCommunityIcons name="wikipedia" size={20} color={Colors.textSecondary} />
                  <Text style={styles.actionText}>और जानें</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => share(item)}
                style={({ pressed }) => [styles.action, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <MaterialCommunityIcons name="share-variant-outline" size={20} color={Colors.textSecondary} />
                <Text style={styles.actionText}>शेयर</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 14, paddingBottom: 32 },
  header: { paddingVertical: 16, paddingHorizontal: 4 },
  title: { fontSize: 24, fontWeight: '800', color: VIOLET },
  subtitle: { fontSize: 16, color: Colors.textSecondary, marginTop: 4 },
  row: { flexDirection: 'row', gap: 12 },
  yearCol: { alignItems: 'center', width: 64 },
  yearChip: {
    backgroundColor: VIOLET, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 4,
    minWidth: 60, alignItems: 'center',
  },
  yearText: { color: Colors.onDark, fontWeight: '800', fontSize: 16, fontVariant: ['tabular-nums'] },
  line: { flex: 1, width: 2, backgroundColor: Colors.border, marginVertical: 4 },
  cardBody: {
    flex: 1, backgroundColor: Colors.surfaceRaised, borderRadius: 14, borderWidth: 1,
    borderColor: Colors.border, padding: 14, marginBottom: 14,
  },
  cardTap: { borderRadius: 10 },
  thumb: { width: '100%', height: 160, borderRadius: 10, marginBottom: 10, backgroundColor: Colors.surface },
  text: { fontSize: 18, lineHeight: 30, color: Colors.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  action: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TAP,
    paddingHorizontal: 10, borderRadius: 10,
  },
  actionText: { fontSize: 15, color: Colors.textSecondary, fontWeight: '600' },
  pressed: { backgroundColor: Colors.pressed },
  empty: { alignItems: 'center', paddingTop: 40, gap: 16, paddingHorizontal: 24 },
  emptyText: { fontSize: 17, color: Colors.textSecondary, textAlign: 'center', lineHeight: 27 },
  retry: {
    minHeight: 52, justifyContent: 'center', paddingHorizontal: 28, borderRadius: 26,
    backgroundColor: VIOLET,
  },
  retryText: { color: Colors.onDark, fontWeight: '700', fontSize: 17 },
  attribution: { fontSize: 13, lineHeight: 20, color: Colors.textMuted, textAlign: 'center', marginTop: 8 },
});
