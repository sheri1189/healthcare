import { Languages } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from './BottomSheet';
import { IconButton } from './IconButton';
import { LanguageSwitcher } from './LanguageSwitcher';

export function LanguageButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton icon={Languages} label={t('language.change')} onPress={() => setOpen(true)} />
      <BottomSheet
        visible={open}
        title={t('language.change')}
        closeLabel={t('common.close')}
        onClose={() => setOpen(false)}
      >
        <LanguageSwitcher onChanged={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}
