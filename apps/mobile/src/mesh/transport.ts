// Embrulha o expo-nearby-connections 1.1.1 (API conferida em node_modules):
// - anuncia e procura ao mesmo tempo com P2P_CLUSTER e nome `APG|<papel>|<nodeId>`;
// - ignora endpoints fora do padrão APG e os barrados por isAllowedPeer;
// - só o lado com nodeId menor pede a conexão (shouldInitiateConnection);
// - no Android, quem pede aceita sozinho; quem anuncia recebe onInvitationReceived
//   e precisa chamar acceptConnection;
// - falha de conexão não gera evento no JS: por isso há timeout + nova tentativa.
import {
  Strategy,
  acceptConnection,
  disconnect,
  onConnected,
  onDisconnected,
  onInvitationReceived,
  onPeerFound,
  onPeerLost,
  onTextReceived,
  rejectConnection,
  requestConnection,
  sendText,
  startAdvertise,
  startDiscovery,
  stopAdvertise,
  stopDiscovery,
  type Unsubscribe,
} from 'expo-nearby-connections';

import {
  encodeEndpointName,
  isAllowedPeer,
  parseEndpointName,
  shouldInitiateConnection,
  type EndpointInfo,
} from '../core';

export interface Peer extends EndpointInfo {
  peerId: string; // endpointId do Nearby (muda a cada sessão)
}

export interface TransportConfig {
  me: EndpointInfo;
  demoMode: boolean;
}

export interface TransportEvents {
  onPeerConnected: (peer: Peer) => void;
  onPeerDisconnected: (peerId: string) => void;
  onText: (peerId: string, text: string) => void;
  onChange: () => void; // listas de vizinhos mudaram
  log: (message: string) => void;
}

const CONNECT_TIMEOUT_MS = 15_000;
const RETRY_EVERY_MS = 5_000;

export class Transport {
  private config: TransportConfig | null = null;
  private subs: Unsubscribe[] = [];
  private retryTimer: ReturnType<typeof setInterval> | null = null;
  readonly connected = new Map<string, Peer>();
  readonly discovered = new Map<string, Peer>();
  private pending = new Map<string, number>(); // peerId -> início do pedido
  running = false;

  constructor(private readonly ev: TransportEvents) {}

  async start(config: TransportConfig): Promise<void> {
    if (this.running) await this.stop();
    this.config = config;
    const name = encodeEndpointName(config.me);
    this.subscribe();
    this.running = true;
    try {
      await startAdvertise(name, Strategy.P2P_CLUSTER);
      this.ev.log(`Anunciando como ${name}`);
    } catch (e) {
      this.ev.log(`Erro ao anunciar: ${errorText(e)}`);
    }
    try {
      await startDiscovery(name, Strategy.P2P_CLUSTER);
      this.ev.log('Procurando vizinhos');
    } catch (e) {
      this.ev.log(`Erro ao procurar: ${errorText(e)}`);
    }
    this.retryTimer = setInterval(() => this.retryPending(), RETRY_EVERY_MS);
    this.ev.onChange();
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.retryTimer) clearInterval(this.retryTimer);
    this.retryTimer = null;
    this.subs.forEach(unsub => unsub());
    this.subs = [];
    await Promise.allSettled([stopAdvertise(), stopDiscovery(), disconnect()]);
    this.connected.clear();
    this.discovered.clear();
    this.pending.clear();
    this.ev.log('Rede desligada');
    this.ev.onChange();
  }

  peers(): Peer[] {
    return [...this.connected.values()];
  }

  async send(peerId: string, text: string): Promise<boolean> {
    try {
      await sendText(peerId, text);
      return true;
    } catch (e) {
      this.ev.log(`Falha ao enviar para ${this.label(peerId)}: ${errorText(e)}`);
      return false;
    }
  }

  /** Envia para todos os conectados, menos `exceptPeer`. Retorna quantos receberam. */
  async sendAll(text: string, exceptPeer?: string): Promise<number> {
    const targets = this.peers().filter(p => p.peerId !== exceptPeer);
    const results = await Promise.all(targets.map(p => this.send(p.peerId, text)));
    return results.filter(Boolean).length;
  }

  label(peerId: string): string {
    const p = this.connected.get(peerId) ?? this.discovered.get(peerId);
    return p ? `${p.role}/${p.nodeId}` : peerId;
  }

  // ---------------------------------------------------------------------------

  private accepts(info: EndpointInfo): boolean {
    const cfg = this.config;
    if (!cfg || info.nodeId === cfg.me.nodeId) return false;
    return isAllowedPeer(cfg.me.role, info.role, cfg.demoMode);
  }

  private subscribe(): void {
    this.subs.push(
      onPeerFound(({ peerId, name }) => {
        const info = parseEndpointName(name);
        if (!info) return; // não é do app
        if (!this.accepts(info)) {
          this.ev.log(`Ignorado (topologia): ${name}`);
          return;
        }
        this.discovered.set(peerId, { ...info, peerId });
        this.ev.log(`Encontrado ${name}`);
        this.ev.onChange();
        this.maybeRequest(peerId);
      }),
      onPeerLost(({ peerId }) => {
        this.discovered.delete(peerId);
        this.pending.delete(peerId);
        this.ev.onChange();
      }),
      onInvitationReceived(({ peerId, name }) => {
        const info = parseEndpointName(name);
        if (!info || !this.accepts(info)) {
          this.ev.log(`Convite recusado: ${name}`);
          void rejectConnection(peerId).catch(() => {});
          return;
        }
        this.ev.log(`Convite aceito: ${name}`);
        acceptConnection(peerId).catch(e => this.ev.log(`Erro ao aceitar ${name}: ${errorText(e)}`));
      }),
      onConnected(({ peerId, name }) => {
        this.pending.delete(peerId);
        const info = parseEndpointName(name) ?? this.discovered.get(peerId);
        if (!info) {
          this.ev.log(`Conectado a endpoint desconhecido ${peerId}; desconectando`);
          void disconnect(peerId).catch(() => {});
          return;
        }
        const peer: Peer = { role: info.role, nodeId: info.nodeId, peerId };
        this.connected.set(peerId, peer);
        this.ev.log(`Conectado: ${peer.role}/${peer.nodeId}`);
        this.ev.onChange();
        this.ev.onPeerConnected(peer);
      }),
      onDisconnected(({ peerId }) => {
        const label = this.label(peerId);
        this.connected.delete(peerId);
        this.pending.delete(peerId);
        this.ev.log(`Desconectado: ${label}`);
        this.ev.onChange();
        this.ev.onPeerDisconnected(peerId);
      }),
      onTextReceived(({ peerId, text }) => this.ev.onText(peerId, text)),
    );
  }

  private maybeRequest(peerId: string): void {
    const cfg = this.config;
    const peer = this.discovered.get(peerId);
    if (!cfg || !peer || !this.running) return;
    if (this.connected.has(peerId) || this.pending.has(peerId)) return;
    if ([...this.connected.values()].some(p => p.nodeId === peer.nodeId)) return;
    if (!shouldInitiateConnection(cfg.me.nodeId, peer.nodeId)) return; // o outro lado pede
    this.pending.set(peerId, Date.now());
    this.ev.log(`Pedindo conexão a ${peer.role}/${peer.nodeId}`);
    requestConnection(peerId).catch(e => {
      this.pending.delete(peerId);
      this.ev.log(`Pedido a ${peer.role}/${peer.nodeId} falhou: ${errorText(e)}`);
    });
  }

  private retryPending(): void {
    const now = Date.now();
    for (const [peerId, since] of this.pending) {
      if (now - since > CONNECT_TIMEOUT_MS) this.pending.delete(peerId);
    }
    for (const peerId of this.discovered.keys()) this.maybeRequest(peerId);
  }
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
