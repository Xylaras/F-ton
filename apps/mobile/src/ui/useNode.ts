import { useSyncExternalStore } from 'react';

import { node, type Snapshot } from '../mesh/node';

export function useNode(): Snapshot {
  return useSyncExternalStore(node.subscribe, node.getSnapshot);
}
