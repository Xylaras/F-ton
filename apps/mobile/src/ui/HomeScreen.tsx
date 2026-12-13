import { Pressable, ScrollView, Text, View } from 'react-native';

import { node } from '../mesh/node';
import { displayName } from '../services/identity';
import { Button, Pill, Toggle } from './components';
import { gLabel } from './labels';
import { C, s } from './theme';
import { useNode } from './useNode';

export function HomeScreen(props: { go: (screen: 'triage' | 'status' | 'setup' | 'debug') => void }) {
  const snap = useNode();
  const id = snap.identity;
  if (!id) return null;
  const kp = snap.kp;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={s.between}>
        <Text style={s.title}>Apagão SOS</Text>
        <Text style={s.muted}>{displayName(id)}</Text>
      </View>

      <View style={[s.row, { flexWrap: 'wrap' }]}>
        <Pill label={snap.online ? 'Online' : 'Offline'} color={snap.online ? C.green : C.border} />
        <Pill label={`${snap.peers.length} vizinho(s)`} color={snap.peers.length > 0 ? C.cyan : C.border} />
        <Pill label={`Fila ${snap.outbox}`} color={C.border} />
        <Pill
          label={kp && kp.kp !== null ? `Kp ${kp.kp.toFixed(1).replace('.', ',')} · G${kp.gScale}` : 'Kp —'}
          color={kp?.readiness ? C.red : C.border}
        />
      </View>

      {kp?.readiness ? (
        <View style={[s.card, { borderColor: C.amber }]}>
          <Text style={[s.h2, { color: C.amber }]}>Prontidão: tempestade solar G{kp.gScale} ({gLabel(kp.gScale)})</Text>
          <Text style={s.text}>Risco de apagão. Mantenha o app aberto e o Bluetooth e o Wi-Fi ligados.</Text>
        </View>
      ) : null}

      {snap.nearbySosAt ? (
        <View style={[s.card, { borderColor: C.red }]}>
          <Text style={[s.h2, { color: C.red }]}>SOS próximo — repassando</Text>
          <Text style={s.muted}>Este celular está levando um pedido de socorro adiante.</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => props.go('triage')}
        style={({ pressed }) => ({
          backgroundColor: C.red,
          borderRadius: 999,
          width: 240,
          height: 240,
          alignSelf: 'center',
          alignItems: 'center',
          justifyContent: 'center',
          marginVertical: 12,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Text style={{ color: C.text, fontSize: 64, fontWeight: '900' }}>SOS</Text>
        <Text style={{ color: C.text, fontSize: 16 }}>Pedir socorro</Text>
      </Pressable>

      {snap.mySos ? <Button label="Ver status do meu SOS" color={C.blue} onPress={() => props.go('status')} /> : null}

      <View style={s.card}>
        <Toggle
          label="Participar da rede"
          hint="Repassa pedidos de socorro de pessoas próximas."
          value={snap.participating}
          onChange={v => void node.setParticipating(v)}
        />
      </View>

      <View style={s.row}>
        <Button label="Configuração" style={{ flex: 1 }} onPress={() => props.go('setup')} />
        <Button label="Debug" style={{ flex: 1 }} onPress={() => props.go('debug')} />
      </View>
    </ScrollView>
  );
}
