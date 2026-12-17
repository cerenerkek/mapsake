import { StyleSheet, Text, View } from 'react-native';

// Başlangıç ekranı. Dosyanın adı "index" olduğu için uygulama açılınca ilk bu ekran gösterilir.
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Mapsake 📍</Text>
      <Text style={styles.subtitle}>Anıların, haritada.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FBF7F0',
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    color: '#2B2420',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    color: '#7A6E66',
  },
});
