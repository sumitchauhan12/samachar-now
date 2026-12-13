import { View, Text, ScrollView, Pressable, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/colors';
import { MIN_TAP } from '../constants/theme';

const CONTACT_EMAIL = 'sumitrajsinghchauhan@gmail.com';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: '1. ऐप क्या करता है',
    body:
      'समाचारग्राम अलग-अलग विश्वसनीय समाचार स्रोतों से खबरें लेकर उनका छोटा हिंदी सारांश दिखाता है। हर खबर के साथ उसका मूल स्रोत लिखा होता है और "पूरी खबर पढ़ें" से आप मूल लेख खोल सकते हैं।',
  },
  {
    title: '2. सामग्री का स्वामित्व',
    body:
      'समाचार लेखों का अधिकार उनके मूल प्रकाशकों के पास है। हम केवल सारांश और मूल लेख का लिंक दिखाते हैं। सारांश AI की मदद से बनाए जाते हैं, इसलिए उनमें गलती हो सकती है — पूरी जानकारी के लिए मूल लेख पढ़ें।',
  },
  {
    title: '3. आपका उपयोग',
    body:
      'आप इस ऐप का उपयोग निजी, गैर-व्यावसायिक रूप से खबरें पढ़ने और शेयर करने के लिए कर सकते हैं। ऐप की सामग्री को बड़े पैमाने पर कॉपी करना या दोबारा प्रकाशित करना मना है।',
  },
  {
    title: '4. आपका डेटा',
    body:
      'हम कोई खाता नहीं बनवाते और कोई व्यक्तिगत जानकारी इकट्ठा नहीं करते। बुकमार्क और पसंद (जैसे फ़ॉन्ट आकार) सिर्फ़ आपके फ़ोन में सहेजे जाते हैं। विस्तार से जानने के लिए गोपनीयता नीति देखें।',
  },
  {
    title: '5. ज़िम्मेदारी की सीमा',
    body:
      'हम खबरों को सही और ताज़ा रखने की पूरी कोशिश करते हैं, लेकिन किसी खबर की सटीकता की गारंटी नहीं देते। किसी खबर के आधार पर लिए गए फ़ैसलों की ज़िम्मेदारी उपयोगकर्ता की होगी।',
  },
  {
    title: '6. बदलाव',
    body:
      'हम समय-समय पर इन शर्तों में बदलाव कर सकते हैं। ऐप का उपयोग जारी रखने का अर्थ है कि आप नई शर्तों से सहमत हैं।',
  },
];

export default function TermsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View testID="terms-screen" style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          testID="terms-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/about'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.backBtn, pressed && { backgroundColor: Colors.pressed }]}
        >
          <Text style={styles.back}>← वापस</Text>
        </Pressable>
        <Text style={styles.title}>सेवा की शर्तें</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>7. संपर्क</Text>
          <Text style={styles.body}>इन शर्तों के बारे में कोई सवाल हो तो हमें ईमेल करें:</Text>
          <Pressable
            onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.emailBtn, pressed && { backgroundColor: Colors.pressed }]}
          >
            <Text style={styles.email}>📧 {CONTACT_EMAIL}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: { minHeight: MIN_TAP, minWidth: 88, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  back: { color: Colors.accentText, fontSize: 17, fontWeight: '700' },
  title: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  content: { padding: 22, paddingBottom: 48 },
  section: { marginBottom: 24 },
  sectionTitle: { color: Colors.text, fontSize: 18, lineHeight: 28, fontWeight: '700', marginBottom: 6 },
  body: { color: Colors.textSecondary, fontSize: 17, lineHeight: 28 },
  emailBtn: { minHeight: MIN_TAP, justifyContent: 'center', borderRadius: 10, marginTop: 4 },
  email: { color: Colors.accentText, fontSize: 16, fontWeight: '700' },
});
