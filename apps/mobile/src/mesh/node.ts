// Guarda o RouterState (persistido), monta o NodeContext e executa cada RouterAction.
// Toda a lógica de roteamento vem de src/core: aqui só transporte, persistência e UI.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Vibration } from 'react-native';

import {
  createInitialState,
  createSos,
  encodePacket,
  peerConnected,
  pruneExpired,
  receivePacket,
  statusChanged,
  toAlertInsert,
  uploadFailed,
  uploadSucceeded,
  type AckStatus,
  type AlertStatus,
  type EmergencyType,
  type KpResponse,
  type NodeContext,
  type RouterAction,
  type RouterResult,
  type RouterState,
  decodePacket,
  type SosPacket,
  type Via,
} from '../core';
import { displayName, loadIdentity, saveIdentity, type Identity } from '../services/identity';
import { cachedPosition, getPosition, startLocationWatch, type Fix } from '../services/location';
import { watchNetwork } from '../services/connectivity';
import { insertAlert, subscribeStatusUpdates } from '../services/supabase';
import { fetchKp } from '../services/kp';
import { Transport, type Peer } from './transport';
import { HELP_DELAY_MS, HELP_MAX_PEERS, SEVERITY_LABEL, distanceM, isSeverity, type Severity } from './severity';

const STATE_KEY = 'apg:router';
const MY_SOS_KEY = 'apg:mySos';
const SIM_OFFLINE_KEY = 'apg:simOffline';
const MAX_LOGS = 200;
const PRUNE_EVERY_MS = 10 * 60 * 1000;
const KP_EVERY_MS = 30 * 1000;
const NEARBY_BANNER_MS = 15 * 1000;
const HELP_TICK_MS = 5 * 1000; // confere se é hora de mandar o aviso de suporte
const UPLOAD_RETRY_MS = 30 * 1000; // a procura pela central nunca para

export type SosProgress = 'CRIADO' | AckStatus;

export interface MySos {
  id: string;
  type: EmergencyType;
  t0: number;
  src: Fix['src'];
  forwardedTo: number; // quantos vizinhos receberam o pedido direto deste aparelho
  progress: SosProgress;
  sev: Severity;
  packet: SosPacket; // vai embutido no aviso de suporte
  helpDueAt: number; // quando o aviso de suporte deve sair
  helpSentTo: string[]; // nodeIds que já receberam o aviso (máx. HELP_MAX_PEERS)
}

/** Aviso de suporte recebido de uma vítima próxima. */
export interface HelpAlert {
  id: string;
  sev: Severity;
  type: EmergencyType;
  victimName: string;
  lat: number | null;
  lon: number | null;
  acc: number | null;
  t0: number;
  receivedAt: number;
  distanceM: number | null;
}

export interface LogLine {
  t: number;
  message: string;
}

export interface Snapshot {
  ready: boolean;
  identity: Identity | null;
  netConnected: boolean;
  simulateOffline: boolean;
  online: boolean;
  participating: boolean;
  peers: Peer[];
  discovered: number;
  outbox: number;
  seen: number;
  uploaded: number;
  mySos: MySos | null;
  uploadError: string | null; // último motivo de falha ao enviar à central
  nearbySosAt: number | null;
  helpAlert: HelpAlert | null;
  kp: KpResponse | null;
  fix: Fix;
  logs: LogLine[];
}

type Listener = () => void;

class MeshNode {
  private state: RouterState = createInitialState();
  private snap: Snapshot = {
    ready: false,
    identity: null,
    netConnected: false,
    simulateOffline: false,
    online: false,
    participating: false,
    peers: [],
    discovered: 0,
    outbox: 0,
    seen: 0,
    uploaded: 0,
    mySos: null,
    uploadError: null,
    nearbySosAt: null,
    helpAlert: null,
    kp: null,
    fix: cachedPosition(),
    logs: [],
  };
  private listeners = new Set<Listener>();
  private transport = new Transport({
    onPeerConnected: peer => {
      this.apply(peerConnected(this.state, peer.peerId, this.ctx()));
      this.sendHelpIfDue();
    },
    onPeerDisconnected: () => {},
    onText: (peerId, text) => this.onText(peerId, text),
    onChange: () => this.refreshCounts(),
    log: m => this.log(m),
  });
  private uploading = new Set<string>();
  private stopRealtime: (() => void) | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private started = false;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private pingSentAt = new Map<string, number>();
  private helpSeen = new Set<string>();

  // ---- store para a UI (useSyncExternalStore) ----
  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = (): Snapshot => this.snap;
  private set(patch: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach(l => l());
  }

  log(message: string): void {
    const logs = [{ t: Date.now(), message }, ...this.snap.logs].slice(0, MAX_LOGS);
    this.set({ logs });
  }

  // ---- ciclo de vida ----
  async init(): Promise<void> {
    if (this.started) return;
    this.started = true;
    const [identity, rawState, rawMySos, rawSim] = await Promise.all([
      loadIdentity(),
      AsyncStorage.getItem(STATE_KEY),
      AsyncStorage.getItem(MY_SOS_KEY),
      AsyncStorage.getItem(SIM_OFFLINE_KEY),
    ]);
    if (rawState) {
      try {
        this.state = JSON.parse(rawState) as RouterState;
      } catch {
        this.state = createInitialState();
      }
    }
    let mySos: MySos | null = null;
    if (rawMySos) {
      try {
        const parsed = JSON.parse(rawMySos) as Partial<MySos>;
        // SOS salvo por uma versão antiga (sem nível): descarta.
        mySos = isSeverity(parsed.sev) && parsed.packet ? (parsed as MySos) : null;
      } catch {
        mySos = null;
      }
    }
    this.state = pruneExpired(this.state, this.ctxFor(identity, false));
    this.set({ ready: true, identity, mySos, simulateOffline: rawSim === '1' });
    this.refreshCounts();
    this.log(`Nó ${identity.nodeId} (${displayName(identity)}) iniciado`);

    watchNetwork(s => {
      this.set({ netConnected: s.connected });
      this.updateOnline();
    });
    // GPS contínuo com o app aberto: o celular que repassa precisa de posição atual.
    startLocationWatch(fix => this.set({ fix }));
    this.timers.push(
      setInterval(() => {
        this.state = pruneExpired(this.state, this.ctx());
        this.persist();
        this.refreshCounts();
      }, PRUNE_EVERY_MS),
      setInterval(() => void this.refreshKp(), KP_EVERY_MS),
      setInterval(() => this.sendHelpIfDue(), HELP_TICK_MS),
      setInterval(() => {
        if (this.snap.online) this.flushPendingUploads();
      }, UPLOAD_RETRY_MS),
    );
    if (identity.setupDone) await this.setParticipating(true);
  }

  // ---- contexto do núcleo ----
  private ctxFor(identity: Identity, online: boolean): NodeContext {
    const fix = cachedPosition();
    return {
      nodeId: identity.nodeId,
      name: displayName(identity),
      online,
      now: Date.now(),
      lat: fix.lat,
      lon: fix.lon,
      random: Math.random,
    };
  }
  private ctx(): NodeContext {
    if (!this.snap.identity) throw new Error('Nó não iniciado');
    return this.ctxFor(this.snap.identity, this.snap.online);
  }

  // ---- execução das ações ----
  private apply(result: RouterResult): void {
    this.state = result.state;
    this.persist();
    this.refreshCounts();
    for (const action of result.actions) this.execute(action);
  }

  private execute(a: RouterAction): void {
    switch (a.type) {
      case 'UPLOAD':
        void this.upload(a.packet, a.via);
        break;
      case 'SEND':
        setTimeout(() => void this.send(a), a.delayMs);
        break;
      case 'NOTIFY_NEARBY_SOS':
        this.set({ nearbySosAt: Date.now() });
        Vibration.vibrate([0, 400, 200, 400]);
        this.log(`SOS próximo (${a.packet.type}) — repassando · ${a.packet.hops.length - 1} salto(s)`);
        setTimeout(() => {
          if (this.snap.nearbySosAt && Date.now() - this.snap.nearbySosAt >= NEARBY_BANNER_MS) {
            this.set({ nearbySosAt: null });
          }
        }, NEARBY_BANNER_MS + 100);
        break;
      case 'NOTIFY_ACK':
        this.updateMySos(a.alertId, s => ({ ...s, progress: a.status }));
        Vibration.vibrate(300);
        this.log(`Confirmação do meu SOS: ${a.status}`);
        break;
      case 'LOG':
        this.log(a.message);
        break;
    }
  }

  private async send(a: Extract<RouterAction, { type: 'SEND' }>): Promise<void> {
    const text = encodePacket(a.packet);
    const what = a.packet.kind === 'SOS' ? `SOS ${a.packet.id.slice(0, 8)}` : `ACK ${a.packet.status}`;
    let count = 0;
    if (a.toPeer === 'ALL') {
      count = await this.transport.sendAll(text, a.exceptPeer);
    } else if (await this.transport.send(a.toPeer, text)) {
      count = 1;
    }
    this.log(`Enviado ${what} a ${count} vizinho(s)`);
    if (a.packet.kind === 'SOS' && count > 0) {
      const id = a.packet.id;
      this.updateMySos(id, s => ({ ...s, forwardedTo: s.forwardedTo + count }));
    }
  }

  private async upload(packet: SosPacket, via: Via): Promise<void> {
    const identity = this.snap.identity;
    if (!identity || this.uploading.has(packet.id)) return;
    this.uploading.add(packet.id);
    this.log(`Enviando SOS ${packet.id.slice(0, 8)} à central (${via}, ${packet.hops.length - 1} salto(s))`);
    const result = await insertAlert(toAlertInsert(packet, identity.nodeId, via), m => {
      this.set({ uploadError: m });
      this.log(m);
    });
    this.uploading.delete(packet.id);
    if (result.ok) {
      this.set({ uploadError: null });
      this.log(result.duplicate ? 'Central já tinha este SOS (outro gateway)' : 'Central recebeu o SOS');
      this.apply(uploadSucceeded(this.state, packet.id, this.ctx()));
    } else {
      this.set({ uploadError: result.error });
      this.log(`Upload desistiu: ${result.error}`);
      this.apply(uploadFailed(this.state, packet.id, this.ctx()));
    }
  }

  // ---- entradas ----
  private onText(peerId: string, text: string): void {
    if (text.startsWith('PING|')) {
      void this.transport.send(peerId, `PONG|${text.slice(5)}`);
      this.log(`Ping recebido de ${this.transport.label(peerId)}`);
      return;
    }
    if (text.startsWith('HELP|')) {
      this.onHelp(peerId, text);
      return;
    }
    if (text.startsWith('PONG|')) {
      const sentAt = this.pingSentAt.get(text.slice(5));
      const rtt = sentAt ? ` em ${Date.now() - sentAt} ms` : '';
      this.log(`Pong de ${this.transport.label(peerId)}${rtt}`);
      return;
    }
    this.apply(receivePacket(this.state, text, peerId, this.ctx()));
  }

  async createSos(type: EmergencyType, sev: Severity): Promise<void> {
    const fix = await getPosition();
    if (fix.src === 'GNSS') this.set({ fix });
    const id = Crypto.randomUUID();
    const result = createSos(
      this.state,
      { id, type, sev, lat: fix.lat, lon: fix.lon, acc: fix.acc, src: fix.src },
      this.ctx(),
    );
    const mySos: MySos = {
      id,
      type,
      t0: result.packet.t0,
      src: fix.src,
      forwardedTo: 0,
      progress: 'CRIADO',
      sev,
      packet: result.packet,
      helpDueAt: result.packet.t0 + HELP_DELAY_MS[sev],
      helpSentTo: [],
    };
    this.set({ mySos });
    void AsyncStorage.setItem(MY_SOS_KEY, JSON.stringify(mySos));
    this.log(`SOS criado (${type}, ${SEVERITY_LABEL[sev]}, local ${fix.src}, ${this.snap.online ? 'online' : 'offline'})`);
    this.apply(result);
    this.sendHelpIfDue(); // nível 3: na hora
  }

  // ---- aviso de suporte (só entre apps; não passa pelo roteador) ----
  /** Manda o aviso aos vizinhos conectados quando chega a hora, até HELP_MAX_PEERS no total. */
  private sendHelpIfDue(): void {
    const sos = this.snap.mySos;
    if (!sos || sos.progress === 'RESGATADO' || Date.now() < sos.helpDueAt) return;
    if (sos.helpSentTo.length >= HELP_MAX_PEERS) return;
    const targets = this.transport
      .peers()
      .filter(p => !sos.helpSentTo.includes(p.nodeId))
      .slice(0, HELP_MAX_PEERS - sos.helpSentTo.length);
    if (targets.length === 0) return;
    const nodeIds = targets.map(p => p.nodeId);
    this.updateMySos(sos.id, s => ({ ...s, helpSentTo: [...s.helpSentTo, ...nodeIds] }));
    const text = `HELP|${sos.sev}|${encodePacket(sos.packet)}`;
    for (const p of targets) {
      void this.transport.send(p.peerId, text).then(ok => {
        if (ok) return;
        // não chegou: libera a vaga para tentar de novo com este ou outro vizinho
        this.updateMySos(sos.id, s => ({ ...s, helpSentTo: s.helpSentTo.filter(n => n !== p.nodeId) }));
      });
    }
    this.log(`Aviso de suporte enviado a ${targets.length} vizinho(s)`);
  }

  private onHelp(peerId: string, text: string): void {
    const rest = text.slice(5);
    const bar = rest.indexOf('|');
    const sev = Number(rest.slice(0, bar));
    const packet = decodePacket(rest.slice(bar + 1));
    // Contrato v3: o nível antes do JSON corresponde ao `sev` do SOS embutido.
    if (bar < 0 || !isSeverity(sev) || !packet || packet.kind !== 'SOS' || packet.sev !== sev) {
      this.log(`Aviso de suporte inválido de ${this.transport.label(peerId)}`);
      return;
    }
    if (this.helpSeen.has(packet.id)) return;
    this.helpSeen.add(packet.id);
    const me = this.snap.fix;
    const dist =
      packet.lat !== null && packet.lon !== null && me.lat !== null && me.lon !== null
        ? distanceM(me.lat, me.lon, packet.lat, packet.lon)
        : null;
    const alert: HelpAlert = {
      id: packet.id,
      sev,
      type: packet.type,
      victimName: packet.hops[0]?.name ?? 'Pessoa próxima',
      lat: packet.lat,
      lon: packet.lon,
      acc: packet.acc,
      t0: packet.t0,
      receivedAt: Date.now(),
      distanceM: dist,
    };
    this.set({ helpAlert: alert });
    Vibration.vibrate(sev === 3 ? [0, 800, 300, 800, 300, 800] : [0, 500, 300, 500]);
    this.log(`AVISO DE SUPORTE: ${alert.victimName} (${SEVERITY_LABEL[sev]}) a ${dist !== null ? `${Math.round(dist)} m` : 'distância desconhecida'}`);
  }

  dismissHelpAlert(): void {
    this.set({ helpAlert: null });
  }

  ping(): void {
    const token = `${this.snap.identity?.nodeId ?? '?'}|${Date.now()}`;
    this.pingSentAt.set(token, Date.now());
    void this.transport.sendAll(`PING|${token}`).then(n => this.log(`Ping enviado a ${n} vizinho(s)`));
  }

  // ---- configurações ----
  async updateIdentity(patch: Partial<Omit<Identity, 'nodeId'>>): Promise<void> {
    const current = this.snap.identity;
    if (!current) return;
    const next = { ...current, ...patch };
    await saveIdentity(next);
    this.set({ identity: next });
    const nameChanged = next.role !== current.role || next.demoMode !== current.demoMode;
    if (nameChanged && this.snap.participating) await this.restartTransport();
  }

  async setParticipating(on: boolean): Promise<void> {
    this.set({ participating: on });
    if (on) await this.restartTransport();
    else await this.transport.stop();
  }

  private async restartTransport(): Promise<void> {
    const id = this.snap.identity;
    if (!id) return;
    await this.transport.start({ me: { role: id.role, nodeId: id.nodeId }, demoMode: id.demoMode });
  }

  async setSimulateOffline(on: boolean): Promise<void> {
    await AsyncStorage.setItem(SIM_OFFLINE_KEY, on ? '1' : '0');
    this.set({ simulateOffline: on });
    this.updateOnline();
  }

  async clearState(): Promise<void> {
    this.state = createInitialState();
    await AsyncStorage.multiRemove([STATE_KEY, MY_SOS_KEY]);
    this.helpSeen.clear();
    this.set({ mySos: null, nearbySosAt: null, helpAlert: null });
    this.refreshCounts();
    this.log('Estado do roteador limpo');
  }

  dismissMySos(): void {
    this.set({ mySos: null });
    void AsyncStorage.removeItem(MY_SOS_KEY);
  }

  // ---- online/offline, Realtime e Kp ----
  private updateOnline(): void {
    const online = this.snap.netConnected && !this.snap.simulateOffline;
    if (online === this.snap.online) return;
    this.set({ online });
    this.log(online ? 'Online' : 'Offline');
    if (online) {
      this.stopRealtime?.();
      this.stopRealtime = subscribeStatusUpdates(
        (alertId, status: AlertStatus) => this.apply(statusChanged(this.state, alertId, status, this.ctx())),
        m => this.log(m),
      );
      void this.refreshKp();
      this.flushPendingUploads();
    } else {
      this.stopRealtime?.();
      this.stopRealtime = null;
    }
  }

  /** Ao ficar online: SOS na fila que ninguém confirmou ainda vão para a central. */
  private flushPendingUploads(): void {
    const id = this.snap.identity;
    if (!id) return;
    // Tira da fila o que passou de PACKET_MAX_AGE_MS antes de enviar (a limpeza
    // periódica roda só a cada 10 min): SOS vencido não vai para a central.
    this.state = pruneExpired(this.state, this.ctx());
    this.persist();
    this.refreshCounts();
    for (const p of this.state.outbox) {
      if (p.kind !== 'SOS' || this.state.uploaded.includes(p.id) || this.state.ackStatus[p.id]) continue;
      void this.upload(p, p.origin === id.nodeId ? 'DIRETO' : 'MESH');
    }
  }

  private async refreshKp(): Promise<void> {
    if (!this.snap.online) return;
    const kp = await fetchKp();
    if (kp) this.set({ kp });
  }

  // ---- auxiliares ----
  private updateMySos(alertId: string, fn: (s: MySos) => MySos): void {
    const current = this.snap.mySos;
    if (!current || current.id !== alertId) return;
    const next = fn(current);
    this.set({ mySos: next });
    void AsyncStorage.setItem(MY_SOS_KEY, JSON.stringify(next));
  }

  private refreshCounts(): void {
    this.set({
      peers: this.transport.peers(),
      discovered: this.transport.discovered.size,
      outbox: this.state.outbox.length,
      seen: Object.keys(this.state.seen).length,
      uploaded: this.state.uploaded.length,
    });
  }

  private persist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      void AsyncStorage.setItem(STATE_KEY, JSON.stringify(this.state));
    }, 300);
  }
}

export const node = new MeshNode();
