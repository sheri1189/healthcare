import { Redirect, Stack } from 'expo-router';

import { ReminderSync } from '@/features/medicines/ReminderSync';
import { useSession } from '@/stores/session';

export default function PatientLayout() {
  const status = useSession((state) => state.status);

  if (status !== 'ready') {
    return <Redirect href="/" />;
  }

  return (
    <>
      <ReminderSync />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
