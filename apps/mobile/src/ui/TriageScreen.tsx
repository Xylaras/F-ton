import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text } from 'react-native';

import type { EmergencyType } from '../core';
import { node } from '../mesh/node';
import { Button, Header } from './components';
import { TYPE_COLOR, TYPE_LABEL } from './labels';
import { s } from './theme';

const TYPES: EmergencyType[] = ['TRAUMA', 'CLINICO', 'PRESO'];

export function TriageScreen(props: { onCancel: () => void; onSent: () => void }) {
  const [busy, setBusy] = useState(false);

  const choose = async (type: EmergencyType) => {
    setBusy(true);
    try {
      await node.createSos(type);
      props.onSent();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Header title="Qual a emergência?" />
      {busy ? (
        <>
          <ActivityIndicator size="large" />
          <Text style={[s.text, { textAlign: 'center' }]}>Obtendo localização (até 5 s)…</Text>
        </>
      ) : (
        <>
          {TYPES.map(t => (
            <Button
              key={t}
              label={TYPE_LABEL[t]}
              color={TYPE_COLOR[t]}
              style={{ paddingVertical: 28 }}
              onPress={() => void choose(t)}
            />
          ))}
          <Button label="Cancelar" onPress={props.onCancel} style={{ marginTop: 20 }} />
        </>
      )}
    </ScrollView>
  );
}
