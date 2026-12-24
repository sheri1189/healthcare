import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/stores/session';

export default function PatientLayout() {
  const status = useSession((state) => state.status);

  if (status !== 'ready') {
    return <Redirect href="/" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
