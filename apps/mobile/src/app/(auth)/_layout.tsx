import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/stores/session';

export default function AuthLayout() {
  const status = useSession((state) => state.status);

  if (status === 'ready') {
    return <Redirect href="/home" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
