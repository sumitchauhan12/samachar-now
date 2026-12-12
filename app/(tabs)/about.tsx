import { View, Text, TouchableOpacity, Linking, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

const PRIVACY_URL = 'https://sumitchauhan12.github.io/samachar-now/privacy/';

const SOURCES = ['अमर उजाला (amarujala.com)', 'BBC हिंदी (bbc.com/hindi)'];

export default function AboutScreen() {
  const router = useRouter();
  const openEmail = () => Linking.openURL('mailto:sumitrajsinghchauhan@gmail.com');

  return (
    <ScrollView testID="about-screen" style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.appName}>समाचारग्राम</Text>
      <Text style={styles.tagline}>हिंदी में ताज़ा और विश्वसनीय खबरें</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>संपर्क करें</Text>
        <Text style={styles.body}>
          किसी भी सुझाव, शिकायत या प्रश्न के लिए हमसे ईमेल करें:
        </Text>
        <TouchableOpacity testID="about-email" onPress={openEmail} style={styles.emailBtn} activeOpacity={0.7}>
          <Text style={styles.emailText}>📧 sumitrajsinghchauhan@gmail.com</Text>
        </TouchableOpacity>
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
          <TouchableOpacity
            testID="about-terms"
            style={styles.link}
            onPress={() => router.push('/terms')}
            activeOpacity={0.7}
          >
            <Text style={styles.linkText}>📋 सेवा की शर्तें पढ़ें</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.linkRow}>
          <TouchableOpacity
            testID="about-privacy"
            style={styles.link}
            onPress={() => Linking.openURL(PRIVACY_URL)}
            activeOpacity={0.7}
          >
            <Text style={styles.linkText}>🔒 गोपनीयता नीति पढ़ें</Text>
          </TouchableOpacity>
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
    backgroundColor: '#0A0A0A',
  },
  content: {
    padding: 24,
    paddingTop: 60,
  },
  appName: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FF6B00',
    marginBottom: 6,
  },
  tagline: {
    fontSize: 14,
    color: '#888',
    marginBottom: 36,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FF6B00',
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#FF6B00',
    paddingLeft: 10,
  },
  body: {
    fontSize: 14,
    color: '#bbb',
    lineHeight: 22,
    marginBottom: 12,
  },
  emailBtn: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#FF6B00',
  },
  emailText: {
    fontSize: 14,
    color: '#FF6B00',
    fontWeight: '600',
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF6B00',
    marginRight: 10,
  },
  sourceText: {
    fontSize: 14,
    color: '#ccc',
  },
  linkRow: {
    marginBottom: 12,
  },
  link: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#FF6B00',
  },
  linkText: {
    fontSize: 14,
    color: '#FF6B00',
    fontWeight: '600',
  },
  footer: {
    marginTop: 16,
    fontSize: 12,
    color: '#444',
    textAlign: 'center',
  },
  footerNote: {
    marginTop: 8,
    fontSize: 11,
    color: '#555',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
