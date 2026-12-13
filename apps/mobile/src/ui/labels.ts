import type { EmergencyType } from '../core';
import type { Severity } from '../mesh/severity';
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

export const SEVERITY_COLOR: Record<Severity, string> = {
  1: C.amber,
  2: '#f97316',
  3: C.red,
};
