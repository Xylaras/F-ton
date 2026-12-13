import { StyleSheet } from 'react-native';

export const C = {
  bg: '#020617',
  card: '#0f172a',
  border: '#1e293b',
  text: '#f8fafc',
  muted: '#94a3b8',
  red: '#dc2626',
  amber: '#f59e0b',
  violet: '#8b5cf6',
  green: '#16a34a',
  blue: '#2563eb',
  cyan: '#06b6d4',
};

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  title: { color: C.text, fontSize: 26, fontWeight: '800' },
  h2: { color: C.text, fontSize: 18, fontWeight: '700', marginTop: 6 },
  text: { color: C.text, fontSize: 16 },
  muted: { color: C.muted, fontSize: 14 },
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  btn: { backgroundColor: C.border, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: C.text, fontSize: 17, fontWeight: '700' },
  mono: { color: C.muted, fontSize: 12, fontFamily: 'monospace' },
});
