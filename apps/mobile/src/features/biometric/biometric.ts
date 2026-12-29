import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricAvailability = 'available' | 'no_hardware' | 'not_enrolled' | 'unavailable';

export type LockStateInput = {
  enabled: boolean;
  signedIn: boolean;
  pathname: string;
  unlockedForSession: boolean;
};

export const shouldLock = ({
  enabled,
  signedIn,
  pathname,
  unlockedForSession,
}: LockStateInput): boolean =>
  enabled && signedIn && !unlockedForSession && !pathname.startsWith('/emergency');

export const availabilityFrom = (hasHardware: boolean, enrolled: boolean): BiometricAvailability => {
  if (!hasHardware) {
    return 'no_hardware';
  }
  return enrolled ? 'available' : 'not_enrolled';
};

export const canEnableBiometric = (availability: BiometricAvailability): boolean =>
  availability === 'available';

export const getBiometricAvailability = async (): Promise<BiometricAvailability> => {
  try {
    const [hasHardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return availabilityFrom(hasHardware, enrolled);
  } catch {
    return 'unavailable';
  }
};

export type UnlockOutcome = 'unlocked' | 'cancelled' | 'failed' | 'unavailable';

export const outcomeFromResult = (result: LocalAuthentication.LocalAuthenticationResult): UnlockOutcome => {
  if (result.success) {
    return 'unlocked';
  }
  if (result.error === 'not_available' || result.error === 'not_enrolled' || result.error === 'passcode_not_set') {
    return 'unavailable';
  }
  if (result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel') {
    return 'cancelled';
  }
  return 'failed';
};

export const authenticateBiometric = async (labels: {
  prompt: string;
  cancel: string;
  fallback: string;
}): Promise<UnlockOutcome> => {
  try {
    const availability = await getBiometricAvailability();
    if (availability !== 'available') {
      return 'unavailable';
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: labels.prompt,
      cancelLabel: labels.cancel,
      fallbackLabel: labels.fallback,
      disableDeviceFallback: false,
    });
    return outcomeFromResult(result);
  } catch {
    return 'unavailable';
  }
};
