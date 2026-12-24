import { useNetInfo } from '@react-native-community/netinfo';

export function useNetwork(): { isOffline: boolean } {
  const { isConnected } = useNetInfo();
  return { isOffline: isConnected === false };
}
