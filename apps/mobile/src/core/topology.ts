// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
import { DEMO_TOPOLOGY, type DemoRole } from './types';

export function isAllowedPeer(me: DemoRole, peer: DemoRole, demoMode: boolean): boolean {
  return !demoMode || me === 'X' || peer === 'X' || DEMO_TOPOLOGY[me].includes(peer);
}

export function shouldInitiateConnection(myNodeId: string, peerNodeId: string): boolean {
  return myNodeId < peerNodeId;
}
