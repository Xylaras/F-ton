import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text } from 'react-native';

import type { EmergencyType } from '../core';
import { node } from '../mesh/node';
import { SEVERITY_EXAMPLES, SEVERITY_LABEL, type Severity } from '../mesh/severity';
import { Button, Header } from './components';
import { SEVERITY_COLOR, TYPE_COLOR, TYPE_LABEL } from './labels';
import { C, s } from './theme';

const TYPES: EmergencyType[] = ['TRAUMA', 'CLINICO', 'PRESO'];
const LEVELS: Severity[] = [3, 2, 1];

export function TriageScreen(props: { onCancel: () => void; onSent: () => void }) {
  const [sev, setSev] = useState<Severity | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async (type: EmergencyType) => {
    if (!sev) return;
    setBusy(true);
    try {
      await node.createSos(type, sev);
      props.onSent();
    } finally {
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <ActivityIndicator size="large" />
        <Text style={[s.text, { textAlign: 'center' }]}>Obtendo localização (até 5 s)…</Text>
      </ScrollView>
    );
  }

  if (!sev) {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.content}>
        <Header title="Qual a gravidade?" />
        {LEVELS.map(level => (
          <Pressable
            key={level}
            accessibilityRole="button"
            onPress={() => setSev(level)}
            style={({ pressed }) => [s.card, { borderColor: SEVERITY_COLOR[level], borderWidth: 3, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[s.title, { color: SEVERITY_COLOR[level] }]}>
              {level} · {SEVERITY_LABEL[level]}
            </Text>
            <Text style={s.text}>{SEVERITY_EXAMPLES[level]}</Text>
            <Text style={s.muted}>
              {level === 3
                ? 'Avisa na hora os 4 celulares mais próximos e procura a central.'
                : `Procura a central; se ninguém confirmar o resgate, avisa os 4 celulares mais próximos após ${level === 2 ? '5' : '10'} min.`}
            </Text>
          </Pressable>
        ))}
        <Button label="Cancelar" onPress={props.onCancel} style={{ marginTop: 12 }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Header title="Qual a emergência?" />
      <Text style={[s.text, { color: SEVERITY_COLOR[sev] }]}>Gravidade: {SEVERITY_LABEL[sev]}</Text>
      {TYPES.map(t => (
        <Button
          key={t}
          label={TYPE_LABEL[t]}
          color={TYPE_COLOR[t]}
          style={{ paddingVertical: 28 }}
          onPress={() => void choose(t)}
        />
      ))}
      <Button label="Voltar" onPress={() => setSev(null)} style={{ marginTop: 20 }} />
      <Button label="Cancelar" onPress={props.onCancel} />
      <Text style={[s.muted, { color: C.muted }]}>O pedido sai pela malha e para a central assim que você escolher.</Text>
    </ScrollView>
  );
}
