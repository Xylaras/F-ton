import { Alert, FlatList, Text, View } from 'react-native';

import { hasApi, hasSupabase } from '../config';
import { node } from '../mesh/node';
import { Button, Header, Toggle } from './components';
import { C, s } from './theme';
import { useNode } from './useNode';

export function DebugScreen(props: { onBack: () => void }) {
  const snap = useNode();
  const id = snap.identity;
  if (!id) return null;
  const f = snap.fix;

  const header = (
    <View style={{ gap: 12, marginBottom: 10 }}>
      <Header title="Debug" onBack={props.onBack} />
      <View style={s.card}>
        <Text style={s.mono}>nó {id.nodeId} · papel {id.role} · demo {id.demoMode ? 'sim' : 'não'}</Text>
        <Text style={s.mono}>
          rede {snap.netConnected ? 'sim' : 'não'} · online {snap.online ? 'sim' : 'não'} · participando{' '}
          {snap.participating ? 'sim' : 'não'}
        </Text>
        <Text style={s.mono}>
          vizinhos {snap.peers.length} · encontrados {snap.discovered} · fila {snap.outbox} · vistos {snap.seen} ·
          enviados à central {snap.uploaded}
        </Text>
        <Text style={s.mono}>
          GPS {f.src} {f.lat !== null ? `${f.lat.toFixed(6)}, ${f.lon?.toFixed(6)} ±${Math.round(f.acc ?? 0)} m` : '—'}
          {f.at ? ` · há ${Math.max(0, Math.round((Date.now() - f.at) / 1000))} s` : ''}
        </Text>
        <Text style={s.mono}>
          supabase {hasSupabase ? 'configurado' : 'SEM .env'} · api {hasApi ? 'configurada' : 'SEM .env'}
        </Text>
        {snap.peers.map(p => (
          <Text key={p.peerId} style={[s.mono, { color: C.cyan }]}>
            ↔ {p.role}/{p.nodeId} ({p.peerId})
          </Text>
        ))}
      </View>
      <Toggle
        label="Simular sem internet"
        hint="Força online = false: este celular só usa a malha."
        value={snap.simulateOffline}
        onChange={v => void node.setSimulateOffline(v)}
      />
      <View style={s.row}>
        <Button label="Ping" color={C.blue} style={{ flex: 1 }} onPress={() => node.ping()} />
        <Button
          label="Limpar estado"
          color={C.red}
          style={{ flex: 1 }}
          onPress={() =>
            Alert.alert('Limpar estado?', 'Apaga fila, vistos e o SOS atual deste aparelho.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Limpar', style: 'destructive', onPress: () => void node.clearState() },
            ])
          }
        />
      </View>
      <Text style={s.h2}>Log</Text>
    </View>
  );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      ListHeaderComponent={header}
      data={snap.logs}
      keyExtractor={(item, i) => `${item.t}-${i}`}
      renderItem={({ item }) => (
        <Text style={s.mono}>
          {new Date(item.t).toLocaleTimeString('pt-BR')} {item.message}
        </Text>
      )}
    />
  );
}
