import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Linking, Image, Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { MIN_TAP } from '../constants/theme';
import { useNewsStore } from '../store/newsStore';
import { timeAgoHindi } from '../services/newsService';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.samachar.now';
const DEEP_COLOR = '#7C2D12';

/** Parse "## heading\ntext\n\n## heading\ntext" into sections. */
function sections(body: string): { heading: string; text: string }[] {
  return body.split(/\n{2,}(?=## )/).map((block) => {
    const m = block.match(/^##\s*(.+)\n([\s\S]*)$/);
    return m ? { heading: m[1].trim(), text: m[2].trim() } : { heading: '', text: block.trim() };
  }).filter((s) => s.text);
}

/** Full "विस्तार से" explainer. */
export default function DeepScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { articles, bookmarkedArticles, fontScale } = useNewsStore();
  const [imageFailed, setImageFailed] = useState(false);
  const article = [...articles, ...bookmarkedArticles].find((a) => a.id === id);
  const size = fontScale === 'xlarge' ? 22 : fontScale === 'large' ? 20.5 : 19;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!article?.bodyHindi) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Header onBack={goBack} />
        <Text style={styles.missing}>यह लेख अभी उपलब्ध नहीं है।</Text>
      </View>
    );
  }

  const parts = sections(article.bodyHindi);
  const words = article.bodyHindi.split(/\s+/).length;
  const share = () => {
    const text = parts.map((p) => `${p.heading ? `*${p.heading}*\n` : ''}${p.text}`).join('\n\n');
    Share.share({
      message: `📖 *${article.titleHindi}*\n\n${text}\n\nस्रोत: ${article.source}\n📰 समाचारग्राम ऐप: ${PLAY_STORE_URL}`,
    }).catch(() => {});
  };

  return (
    <View testID="deep-screen" style={[styles.container, { paddingTop: insets.top }]}>
      <Header onBack={goBack} onShare={share} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {article.imageUrl && !imageFailed ? (
          <Image
            source={{ uri: article.imageUrl }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <View style={styles.kicker}>
          <Text style={styles.kickerText}>📖 विस्तार से</Text>
        </View>
        <Text style={styles.title}>{article.titleHindi}</Text>
        <Text style={styles.meta}>
          {article.sourceCount ?? 1} प्रकाशकों की रिपोर्ट पर आधारित · पढ़ने में {Math.max(1, Math.round(words / 180))} मिनट · {timeAgoHindi(article.publishedAt)}
        </Text>

        {parts.map((p, i) => (
          <View key={i} style={styles.section}>
            {p.heading ? <Text style={styles.heading}>{p.heading}</Text> : null}
            <Text style={[styles.body, { fontSize: size, lineHeight: Math.round(size * 1.65) }]}>{p.text}</Text>
          </View>
        ))}

        <View style={styles.sourcesBox}>
          <Text style={styles.sourcesTitle}>यह लेख इन रिपोर्टों पर आधारित है</Text>
          {(article.sources ?? []).map((s) => (
            <Pressable
              key={s.url}
              onPress={() => Linking.openURL(s.url).catch(() => {})}
              style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
              accessibilityRole="link"
            >
              <MaterialCommunityIcons name="check-decagram" size={20} color={Colors.success} />
              <Text style={styles.sourceName}>{s.source}</Text>
              <Text style={styles.sourceOpen}>पढ़ें →</Text>
            </Pressable>
          ))}
          <Text style={styles.disclaimer}>
            यह विश्लेषण AI की मदद से केवल ऊपर दी गई रिपोर्टों से लिखा गया है। हर संख्या मूल रिपोर्ट से मिलाई गई है।
            कोई गलती दिखे तो खबर के कार्ड पर "रिपोर्ट" दबाएँ।
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function Header({ onBack, onShare }: { onBack: () => void; onShare?: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        testID="deep-back"
        onPress={onBack}
        accessibilityRole="button"
        style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
      >
        <Text style={styles.back}>← वापस</Text>
      </Pressable>
      {onShare ? (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel="शेयर"
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="share-variant-outline" size={24} color={Colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  headerBtn: { minHeight: MIN_TAP, minWidth: MIN_TAP, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 10, borderRadius: 10 },
  back: { fontSize: 17, fontWeight: '700', color: Colors.accentText },
  pressed: { backgroundColor: Colors.pressed },
  missing: { padding: 24, fontSize: 17, color: Colors.textSecondary },
  content: { paddingHorizontal: 18, paddingTop: 12 },
  image: { width: '100%', height: 200, borderRadius: 14, marginBottom: 14, backgroundColor: Colors.surface },
  kicker: { alignSelf: 'flex-start', backgroundColor: DEEP_COLOR, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 },
  kickerText: { color: Colors.onDark, fontWeight: '700', fontSize: 14 },
  title: { fontSize: 25, lineHeight: 37, fontWeight: '800', color: Colors.text, marginTop: 10 },
  meta: { fontSize: 14, color: Colors.textMuted, marginTop: 6, marginBottom: 8 },
  section: { marginTop: 16 },
  heading: { fontSize: 19, fontWeight: '800', color: DEEP_COLOR, marginBottom: 6 },
  body: { color: Colors.text },
  sourcesBox: {
    marginTop: 28, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.surfaceRaised,
  },
  sourcesTitle: { fontSize: 16, fontWeight: '800', color: Colors.text, marginBottom: 6 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, borderRadius: 10, paddingHorizontal: 4 },
  sourceName: { flex: 1, fontSize: 16, fontWeight: '700', color: Colors.text },
  sourceOpen: { fontSize: 15, color: Colors.accentText, fontWeight: '700' },
  disclaimer: { fontSize: 13, lineHeight: 20, color: Colors.textMuted, marginTop: 10 },
});
