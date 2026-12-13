import { Linking, Text, View } from 'react-native';

import { node } from '../mesh/node';
import { SEVERITY_LABEL } from '../mesh/severity';
import { Button } from './components';
import { SEVERITY_COLOR, TYPE_LABEL } from './labels';
import { C, s } from './theme';
import { useNode } from './useNode';

/** Aviso de suporte vindo de uma vítima próxima. Fica por cima de qualquer tela. */
export function HelpAlertCard() {
  const { helpAlert: a } = useNode();
  if (!a) return null;
  const color = SEVERITY_COLOR[a.sev];
  const hasPos = a.lat !== null && a.lon !== null;
  const coords = hasPos ? `${a.lat!.toFixed(6)}, ${a.lon!.toFixed(6)}` : null;
  const time = new Date(a.t0).toLocaleTimeString('pt-BR');

  return (
    <View style={[s.card, { borderColor: color, borderWidth: 3, margin: 12, backgroundColor: '#1c0a0a' }]}>
      <Text style={[s.title, { color, fontSize: 22 }]}>🚨 Alguém perto precisa de suporte</Text>
      <Text style={s.text}>
        {a.victimName} acionou o SOS às {time} · {SEVERITY_LABEL[a.sev]} · {TYPE_LABEL[a.type]}
      </Text>
      <Text style={[s.text, { fontWeight: '700' }]}>
        {a.distanceM !== null ? `A cerca de ${Math.round(a.distanceM)} m de você` : 'Distância desconhecida'}
        {a.acc !== null ? ` (±${Math.round(a.acc)} m)` : ''}
      </Text>
      {coords ? <Text selectable style={s.mono}>{coords}</Text> : <Text style={s.muted}>Sem localização da vítima.</Text>}
      <View style={s.row}>
        {coords ? (
          <Button
            label="Abrir no mapa"
            color={C.blue}
            style={{ flex: 1 }}
            onPress={() =>
              void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${a.lat!.toFixed(6)},${a.lon!.toFixed(6)}`)
            }
          />
        ) : null}
        <Button label="Dispensar" style={{ flex: 1 }} onPress={() => node.dismissHelpAlert()} />
      </View>
    </View>
  );
}
