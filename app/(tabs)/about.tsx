import { View, Text, Pressable, Linking, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { MIN_TAP } from '../../constants/theme';

const PRIVACY_URL = 'https://sumitchauhan12.github.io/samachar-now/privacy/';

const SOURCES = ['अमर उजाला (amarujala.com)', 'BBC हिंदी (bbc.com/hindi)'];

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const openEmail = () => Linking.openURL('mailto:sumitrajsinghchauhan@gmail.com');

  return (
    <ScrollView
      testID="about-screen"
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
    >
      <Text style={styles.appName}>समाचारग्राम</Text>
      <Text style={styles.tagline}>हिंदी में ताज़ा और विश्वसनीय खबरें</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>संपर्क करें</Text>
        <Text style={styles.body}>
          किसी भी सुझाव, शिकायत या प्रश्न के लिए हमसे ईमेल करें:
        </Text>
        <Pressable
          testID="about-email"
          onPress={openEmail}
          accessibilityRole="link"
          style={({ pressed }) => [styles.emailBtn, pressed && styles.pressed]}
        >
          <Text style={styles.emailText}>📧 sumitrajsinghchauhan@gmail.com</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>समाचार स्रोत</Text>
        <Text style={styles.body}>
          हम इन विश्वसनीय समाचार संस्थाओं से समाचार प्रदान करते हैं:
        </Text>
        {SOURCES.map((src) => (
          <View key={src} style={styles.sourceRow}>
            <View style={styles.dot} />
            <Text style={styles.sourceText}>{src}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>नीति और शर्तें</Text>
        <View style={styles.linkRow}>
          <Pressable
            testID="about-terms"
            onPress={() => router.push('/terms')}
            accessibilityRole="link"
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Text style={styles.linkText}>📋 सेवा की शर्तें पढ़ें</Text>
          </Pressable>
        </View>
        <View style={styles.linkRow}>
          <Pressable
            testID="about-privacy"
            onPress={() => Linking.openURL(PRIVACY_URL)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}
          >
            <Text style={styles.linkText}>🔒 गोपनीयता नीति पढ़ें</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>AI सारांश के बारे में</Text>
        <Text style={styles.body}>
          हर खबर का छोटा हिंदी सारांश AI (कृत्रिम बुद्धिमत्ता) की मदद से, केवल मूल प्रकाशक के लेख के आधार पर बनाया जाता है। हर सारांश को प्रकाशित करने से पहले स्वचालित जांच से गुज़ारा जाता है (जैसे हर संख्या मूल लेख से मेल खाए, कोई अनुमान या राय न हो)। फिर भी गलती संभव है — पूरी जानकारी के लिए "पूरी खबर पढ़ें" से मूल लेख ज़रूर देखें, और कोई गलती दिखे तो खबर पर "रिपोर्ट" बटन दबाएँ।
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ऐप के बारे में</Text>
        <Text style={styles.body}>
          समाचारग्राम एक स्वतंत्र हिंदी समाचार ऐप है जो प्रमुख स्रोतों से समाचार लेकर हिंदी में सारांश देता है। हम कोई व्यक्तिगत डेटा संग्रहीत नहीं करते और कोई विज्ञापन नहीं दिखाते।
        </Text>
      </View>

      <Text style={styles.footer}>संस्करण {Constants.expoConfig?.version ?? ''} · © 2026 समाचारग्राम</Text>
      <Text style={styles.footerNote}>भारतीय हिंदी उपयोगकर्ताओं के लिए बनाया गया</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  appName: {
    fontSize: 32,
    lineHeight: 46,
    fontWeight: '800',
    color: Colors.accentText,
  },
  tagline: {
    fontSize: 17,
    lineHeight: 26,
    color: Colors.textSecondary,
    marginBottom: 30,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    lineHeight: 30,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    paddingLeft: 10,
  },
  body: {
    fontSize: 17,
    color: Colors.textSecondary,
    lineHeight: 28,
    marginBottom: 12,
  },
  emailBtn: {
    minHeight: 52,
    justifyContent: 'center',
    backgroundColor: Colors.surfaceRaised,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: Colors.accentStrong,
  },
  emailText: {
    fontSize: 16,
    color: Colors.accentText,
    fontWeight: '700',
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accentStrong,
    marginRight: 10,
  },
  sourceText: {
    fontSize: 17,
    lineHeight: 26,
    color: Colors.text,
  },
  linkRow: {
    marginBottom: 12,
  },
  link: {
    minHeight: MIN_TAP + 4,
    justifyContent: 'center',
    backgroundColor: Colors.surfaceRaised,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: Colors.accentStrong,
  },
  linkText: {
    fontSize: 17,
    color: Colors.accentText,
    fontWeight: '700',
  },
  pressed: {
    backgroundColor: Colors.accentTint,
  },
  footer: {
    marginTop: 16,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  footerNote: {
    marginTop: 8,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
