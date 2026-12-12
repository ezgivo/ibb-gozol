import { StyleSheet, Text, View } from 'react-native';

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        GözOl
      </Text>
      <Text style={styles.body}>Uygulama hazırlanıyor.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { color: '#FFFFFF', fontSize: 34, fontWeight: '700' },
  body: { color: '#FFFFFF', fontSize: 20, textAlign: 'center' },
});
