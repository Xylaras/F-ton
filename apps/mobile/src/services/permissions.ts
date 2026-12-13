import { Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';
import * as Location from 'expo-location';

function requiredPermissions(): Permission[] {
  const P = PermissionsAndroid.PERMISSIONS;
  const list: Permission[] = [P.ACCESS_FINE_LOCATION, P.ACCESS_COARSE_LOCATION];
  const api = typeof Platform.Version === 'number' ? Platform.Version : 0;
  if (api >= 31) list.push(P.BLUETOOTH_SCAN, P.BLUETOOTH_ADVERTISE, P.BLUETOOTH_CONNECT);
  if (api >= 33) list.push(P.NEARBY_WIFI_DEVICES);
  return list;
}

export async function hasAllPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const results = await Promise.all(requiredPermissions().map(p => PermissionsAndroid.check(p)));
  return results.every(Boolean);
}

/** Pede todas as permissões do Nearby e da localização. Retorna as que faltaram. */
export async function requestAllPermissions(): Promise<string[]> {
  if (Platform.OS !== 'android') return ['android'];
  const result = await PermissionsAndroid.requestMultiple(requiredPermissions());
  return Object.entries(result)
    .filter(([, status]) => status !== PermissionsAndroid.RESULTS.GRANTED)
    .map(([perm]) => perm.replace('android.permission.', ''));
}

export async function isLocationServiceOn(): Promise<boolean> {
  try {
    return await Location.hasServicesEnabledAsync();
  } catch {
    return false;
  }
}

/** Mostra o diálogo do sistema para ligar a localização. */
export async function askToEnableLocation(): Promise<boolean> {
  try {
    await Location.enableNetworkProviderAsync();
  } catch {
    // usuário recusou
  }
  return isLocationServiceOn();
}

export async function openBluetoothSettings(): Promise<void> {
  try {
    await Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS');
  } catch {
    await Linking.openSettings();
  }
}

export async function openWifiSettings(): Promise<void> {
  try {
    await Linking.sendIntent('android.settings.WIFI_SETTINGS');
  } catch {
    await Linking.openSettings();
  }
}
