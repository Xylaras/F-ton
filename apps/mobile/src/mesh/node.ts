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
  type SosPacket,
  type Via,
} from '../core';
import { displayName, loadIdentity, saveIdentity, type Identity } from '../services/identity';
import { cachedPosition, getPosition, startLocationRefresh, type Fix } from '../services/location';
import { watchNetwork } from '../services/connectivity';
import { insertAlert, subscribeStatusUpdates } from '../services/supabase';
import { fetchKp } from '../services/kp';
import { Transport, type Peer } from './transport';

const STATE_KEY = 'apg:router';
const MY_SOS_KEY = 'apg:mySos';
const SIM_OFFLINE_KEY = 'apg:simOffline';
const MAX_LOGS = 200;
const PRUNE_EVERY_MS = 10 * 60 * 1000;
const KP_EVERY_MS = 30 * 1000;
const NEARBY_BANNER_MS = 15 * 1000;

export type SosProgress = 'CRIADO' | AckStatus;

export interface MySos {
  id: string;
  type: EmergencyType;
  t0: number;
  src: Fix['src'];
  forwardedTo: number; // quantos vizinhos receberam o pedido direto deste aparelho
  progress: SosProgress;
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
    kp: null,
    fix: cachedPosition(),
    logs: [],
  };
  private listeners = new Set<Listener>();
  private transport = new Transport({
    onPeerConnected: peer => this.apply(peerConnected(this.state, peer.peerId, this.ctx())),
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
        mySos = JSON.parse(rawMySos) as MySos;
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
    startLocationRefresh(
      () => (this.snap.kp?.readiness ? 60_000 : 5 * 60_000),
      fix => this.set({ fix }),
    );
    this.timers.push(
      setInterval(() => {
        this.state = pruneExpired(this.state, this.ctx());
        this.persist();
        this.refreshCounts();
      }, PRUNE_EVERY_MS),
      setInterval(() => void this.refreshKp(), KP_EVERY_MS),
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
    if (text.startsWith('PONG|')) {
      const sentAt = this.pingSentAt.get(text.slice(5));
      const rtt = sentAt ? ` em ${Date.now() - sentAt} ms` : '';
      this.log(`Pong de ${this.transport.label(peerId)}${rtt}`);
      return;
    }
    this.apply(receivePacket(this.state, text, peerId, this.ctx()));
  }

  async createSos(type: EmergencyType): Promise<void> {
    const fix = await getPosition();
    this.set({ fix: fix.src === 'GNSS' ? fix : this.snap.fix });
    const id = Crypto.randomUUID();
    const result = createSos(
      this.state,
      { id, type, lat: fix.lat, lon: fix.lon, acc: fix.acc, src: fix.src },
      this.ctx(),
    );
    const mySos: MySos = { id, type, t0: result.packet.t0, src: fix.src, forwardedTo: 0, progress: 'CRIADO' };
    this.set({ mySos });
    void AsyncStorage.setItem(MY_SOS_KEY, JSON.stringify(mySos));
    this.log(`SOS criado (${type}, local ${fix.src}, ${this.snap.online ? 'online' : 'offline'})`);
    this.apply(result);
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
    this.set({ mySos: null, nearbySosAt: null });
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
