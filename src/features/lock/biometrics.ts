import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

/** True when the device can unlock with biometrics or at least a device passcode. */
export async function biometricsAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

export async function authenticate(promptMessage: string, cancelLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: false });
  return result.success;
}
