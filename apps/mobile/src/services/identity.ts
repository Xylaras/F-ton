import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

import type { DemoRole } from '../core';

export interface Identity {
  nodeId: string; // 8 hex, gerado na 1ª abertura
  role: DemoRole;
  demoMode: boolean;
  setupDone: boolean;
}

const KEY = 'apg:identity';

function newNodeId(): string {
  return Array.from(Crypto.getRandomBytes(4), b => b.toString(16).padStart(2, '0')).join('');
}

export function displayName(id: Pick<Identity, 'role' | 'nodeId'>): string {
  return id.role === 'X' ? `Celular ${id.nodeId.slice(0, 4)}` : `Celular ${id.role}`;
}

export async function loadIdentity(): Promise<Identity> {
  const raw = await AsyncStorage.getItem(KEY);
  if (raw) {
    try {
      const saved = JSON.parse(raw) as Partial<Identity>;
      if (typeof saved.nodeId === 'string' && /^[0-9a-f]{8}$/.test(saved.nodeId)) {
        return {
          nodeId: saved.nodeId,
          role: saved.role ?? 'X',
          demoMode: saved.demoMode ?? true,
          setupDone: saved.setupDone ?? false,
        };
      }
    } catch {
      // corrompido: recria abaixo
    }
  }
  const fresh: Identity = { nodeId: newNodeId(), role: 'X', demoMode: true, setupDone: false };
  await saveIdentity(fresh);
  return fresh;
}

export async function saveIdentity(id: Identity): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(id));
}
