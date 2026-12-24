import { UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { useActiveProfile } from '@/features/profiles/activeProfile';

import type { EmergencyCard } from './schema';

type Props = {
  current: EmergencyCard['values'];
  onFill: (values: EmergencyCard['values']) => void;
};

export function FillFromProfile({ current, onFill }: Props) {
  const { t } = useTranslation();
  const { profile } = useActiveProfile();

  if (!profile) {
    return null;
  }

  const contact = profile.emergency_contacts[0];
  const fill = () =>
    onFill({
      ...current,
      name: profile.name,
      bloodGroup: profile.blood_group ?? current.bloodGroup,
      allergies: profile.allergies.length > 0 ? profile.allergies.join(', ') : current.allergies,
      conditions: profile.conditions.length > 0 ? profile.conditions.join(', ') : current.conditions,
      contactName: contact?.name ?? current.contactName,
      contactPhone: contact?.phone ?? current.contactPhone,
    });

  return (
    <Button
      label={t('emergencyCard.fillFromProfile', { name: profile.name })}
      icon={UserRound}
      variant="outline"
      onPress={fill}
    />
  );
}
