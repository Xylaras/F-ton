import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import type { DemoRole } from '../core';
import { node } from '../mesh/node';
import { displayName } from '../services/identity';
import {
  askToEnableLocation,
  hasAllPermissions,
  isLocationServiceOn,
  openBluetoothSettings,
  openWifiSettings,
  requestAllPermissions,
} from '../services/permissions';
import { Button, Check, Header, Toggle } from './components';
import { C, s } from './theme';
import { useNode } from './useNode';

const ROLES: DemoRole[] = ['A', 'B', 'C', 'X'];

export function SetupScreen(props: { onDone: () => void }) {
  const snap = useNode();
  const id = snap.identity;
  const [perms, setPerms] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [locOn, setLocOn] = useState(false);
  const [btOn, setBtOn] = useState(false);
  const [wifiOn, setWifiOn] = useState(false);

  const refresh = useCallback(async () => {
    setPerms(await hasAllPermissions());
    setLocOn(await isLocationServiceOn());
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!id) return null;

  const ask = async () => {
    setMissing(await requestAllPermissions());
    await refresh();
  };

  const finish = async () => {
    await node.updateIdentity({ setupDone: true });
    await node.setParticipating(true);
    props.onDone();
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Header title="Configuração" onBack={id.setupDone ? props.onDone : undefined} />
      <Text style={s.muted}>Nó {id.nodeId} · {displayName(id)}</Text>

      <View style={s.card}>
        <Text style={s.h2}>Papel neste aparelho</Text>
        <View style={s.row}>
          {ROLES.map(r => (
            <Button
              key={r}
              label={r === 'X' ? 'Livre' : r}
              color={id.role === r ? C.blue : undefined}
              style={{ flex: 1 }}
              onPress={() => void node.updateIdentity({ role: r })}
            />
          ))}
        </View>
        <Toggle
          label="Modo demo (palco)"
          hint="A só fala com B, B com A e C, C com B. Desligado: todos com todos."
          value={id.demoMode}
          onChange={v => void node.updateIdentity({ demoMode: v })}
        />
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Checklist</Text>
        <Check ok={perms} label="Permissões concedidas">
          <Button label="Conceder" onPress={() => void ask()} style={{ paddingVertical: 8 }} />
        </Check>
        {missing.length > 0 ? <Text style={[s.muted, { color: C.amber }]}>Faltou: {missing.join(', ')}</Text> : null}
        <Check ok={locOn} label="Localização ligada">
          <Button label="Ligar" onPress={() => void askToEnableLocation().then(setLocOn)} style={{ paddingVertical: 8 }} />
        </Check>
        <Check ok={btOn} label="Bluetooth ligado">
          <Button label="Abrir" onPress={() => void openBluetoothSettings()} style={{ paddingVertical: 8 }} />
        </Check>
        <Toggle label="Confirmo: Bluetooth ligado" value={btOn} onChange={setBtOn} />
        <Check ok={wifiOn} label="Wi-Fi ligado (não precisa de internet)">
          <Button label="Abrir" onPress={() => void openWifiSettings()} style={{ paddingVertical: 8 }} />
        </Check>
        <Toggle label="Confirmo: Wi-Fi ligado" value={wifiOn} onChange={setWifiOn} />
        <Check ok={snap.online} label={snap.online ? 'Internet: online (gateway)' : 'Internet: offline (só malha)'} />
        <Text style={s.muted}>O Nearby não liga o Bluetooth nem o Wi-Fi sozinho: ligue-os e confirme acima.</Text>
      </View>

      <Button
        label="Concluir e entrar na rede"
        color={C.green}
        disabled={!perms}
        onPress={() => void finish()}
      />
      {!perms ? <Text style={s.muted}>Conceda as permissões para continuar.</Text> : null}
      <Button label="Atualizar checklist" onPress={() => void refresh()} />
    </ScrollView>
  );
}
