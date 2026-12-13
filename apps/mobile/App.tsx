import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { StyleSheet, Text, View } from 'react-native';

import { DEFAULT_TTL, PROTOCOL_VERSION } from './src/core/types';

// Tela provisória da A1: só confirma que o build nativo roda no celular
// e que o núcleo sincronizado (src/core) é importável.
export default function App() {
  useKeepAwake();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Apagão SOS</Text>
      <Text style={styles.subtitle}>
        Build de desenvolvimento OK · protocolo v{PROTOCOL_VERSION} · TTL {DEFAULT_TTL}
      </Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: { color: '#f8fafc', fontSize: 32, fontWeight: '800' },
  subtitle: { color: '#94a3b8', fontSize: 16, marginTop: 12, textAlign: 'center' },
});
