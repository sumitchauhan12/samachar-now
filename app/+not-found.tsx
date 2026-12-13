import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../constants/colors';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'पृष्ठ नहीं मिला' }} />
      <View style={styles.container}>
        <Text style={styles.emoji}>😕</Text>
        <Text style={styles.title}>यह पृष्ठ मौजूद नहीं है!</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>मुख्य पृष्ठ पर जाएँ</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    gap: 16,
  },
  emoji: { fontSize: 56 },
  title: { fontSize: 20, fontWeight: '700', color: Colors.text },
  link: {},
  linkText: { color: Colors.accentText, fontSize: 17, fontWeight: '700' },
});
