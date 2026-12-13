import * as Network from 'expo-network';

export interface NetStatus {
  connected: boolean; // tem rede e a internet não foi dada como inalcançável
}

function toStatus(s: Network.NetworkState): NetStatus {
  return { connected: s.isConnected === true && s.isInternetReachable !== false };
}

/** Observa a rede. A chave "Simular sem internet" é aplicada em node.ts. */
export function watchNetwork(onChange: (s: NetStatus) => void): () => void {
  void Network.getNetworkStateAsync().then(s => onChange(toStatus(s))).catch(() => onChange({ connected: false }));
  const sub = Network.addNetworkStateListener(s => onChange(toStatus(s)));
  return () => sub.remove();
}
