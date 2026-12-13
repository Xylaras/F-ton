import type { EmergencyType } from '../core';
import { C } from './theme';

export const TYPE_LABEL: Record<EmergencyType, string> = {
  TRAUMA: 'Trauma',
  CLINICO: 'Clínico',
  PRESO: 'Preso ou isolado',
};

export const TYPE_COLOR: Record<EmergencyType, string> = {
  TRAUMA: C.red,
  CLINICO: C.amber,
  PRESO: C.violet,
};

const G_LABEL = ['calmo', 'menor', 'moderada', 'forte', 'severa', 'extrema'];
export function gLabel(g: number): string {
  return G_LABEL[g] ?? '';
}
