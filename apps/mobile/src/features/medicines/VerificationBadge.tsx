import { ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';

import type { VerificationStatus } from './schema';

type Props = {
  source: 'manual' | 'ai';
  verificationStatus: VerificationStatus;
};

export function VerificationBadge({ source, verificationStatus }: Props) {
  const { t } = useTranslation();
  if (source !== 'ai') {
    return null;
  }
  if (verificationStatus === 'verified') {
    return <Badge tone="success" icon={ShieldCheck} label={t('medicines.verification.verified')} />;
  }
  return <Badge tone="warning" icon={ShieldAlert} label={t('medicines.verification.unverified')} />;
}
