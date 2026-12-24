import { Redirect } from 'expo-router';

import { useSettings } from '@/stores/settings';

export default function Index() {
  const languageChosen = useSettings((state) => state.languageChosen);
  return <Redirect href={languageChosen ? '/home' : '/language'} />;
}
