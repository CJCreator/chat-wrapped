'use client';

import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { button } from '@/components/ui/button';
import { canInstall, promptInstall, subscribeInstall } from '@/lib/install';
import { useT } from '@/lib/i18n/I18nProvider';

export function InstallButton() {
  const { t } = useT();
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  if (!installable) return null;
  return (
    <button type="button" data-install-button onClick={() => void promptInstall()} className={button('ghost')}>
      <Download size={18} aria-hidden="true" />
      {t('install.button')}
    </button>
  );
}
