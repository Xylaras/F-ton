import { ScrollView, Text, View } from 'react-native';

import { node, type SosProgress } from '../mesh/node';
import { HELP_MAX_PEERS, SEVERITY_LABEL } from '../mesh/severity';
import { Button, Header } from './components';
import { SEVERITY_COLOR, TYPE_COLOR, TYPE_LABEL } from './labels';
import { C, s } from './theme';
import { useNode } from './useNode';

const RANK: Record<SosProgress, number> = { CRIADO: 0, RECEBIDO: 1, DESPACHADO: 2, RESGATADO: 3 };

export function StatusScreen(props: { onBack: () => void }) {
  const snap = useNode();
  const sos = snap.mySos;
  if (!sos) {
    return (
      <View style={[s.screen, s.content]}>
        <Header title="Meu SOS" onBack={props.onBack} />
        <Text style={s.text}>Nenhum pedido ativo.</Text>
      </View>
    );
  }
  const rank = RANK[sos.progress];
  const steps: { label: string; done: boolean }[] = [
    { label: 'Pedido criado', done: true },
    {
      label: sos.forwardedTo > 0 ? `Repassado a ${sos.forwardedTo} vizinho(s)` : 'Procurando vizinhos ou internet…',
      done: sos.forwardedTo > 0 || rank >= 1,
    },
    { label: 'Central recebeu', done: rank >= 1 },
    { label: 'SAMU a caminho', done: rank >= 2 },
    { label: 'Resgatado', done: rank >= 3 },
  ];
  const time = new Date(sos.t0).toLocaleTimeString('pt-BR');

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Header title="Meu SOS" onBack={props.onBack} />
      <View style={[s.card, { borderColor: TYPE_COLOR[sos.type] }]}>
        <Text style={[s.h2, { color: TYPE_COLOR[sos.type] }]}>{TYPE_LABEL[sos.type]}</Text>
        <Text style={[s.text, { color: SEVERITY_COLOR[sos.sev], fontWeight: '700' }]}>Gravidade: {SEVERITY_LABEL[sos.sev]}</Text>
        <Text style={s.muted}>
          Criado às {time} · localização {sos.src === 'GNSS' ? 'GPS' : sos.src === 'CACHE' ? 'última conhecida' : 'indisponível'}
        </Text>
      </View>
      <View style={s.card}>
        {steps.map(step => (
          <Text key={step.label} style={[s.text, { fontSize: 20, color: step.done ? C.text : C.muted }]}>
            {step.done ? '🟢' : '⚪'} {step.label}
          </Text>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.text}>
          {sos.helpSentTo.length > 0
            ? `Aviso de suporte enviado a ${sos.helpSentTo.length} celular(es) próximo(s) (máx. ${HELP_MAX_PEERS})`
            : Date.now() < sos.helpDueAt
              ? `Aviso de suporte aos celulares próximos às ${new Date(sos.helpDueAt).toLocaleTimeString('pt-BR')}`
              : 'Aviso de suporte: aguardando um celular próximo conectar…'}
        </Text>
      </View>
      {rank === 0 ? (
        <View style={[s.card, { borderColor: C.amber }]}>
          <Text style={[s.text, { color: C.amber }]}>
            {snap.online ? 'Online: enviando direto à central…' : 'Sem internet: aguardando vizinhos na rede.'}
          </Text>
          {snap.uploadError ? <Text style={s.muted}>Último erro: {snap.uploadError}</Text> : null}
        </View>
      ) : null}
      <Text style={s.muted}>Mantenha o app aberto. O pedido continua sendo repassado quando novos vizinhos aparecem.</Text>
      {rank >= 3 ? <Button label="Encerrar" onPress={() => { node.dismissMySos(); props.onBack(); }} /> : null}
    </ScrollView>
  );
}
