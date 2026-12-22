'use client';

import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { canInstall, promptInstall, subscribeInstall } from '@/lib/install';
import { useT } from '@/lib/i18n/I18nProvider';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

export function InstallButton({ className = '' }: { className?: string }) {
  const { t } = useT();
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  if (!installable) return null;
  return (
    <button
      type="button"
      data-install-button
      onClick={() => void promptInstall()}
      className={`inline-flex min-h-11 min-w-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-elev ${FOCUS} ${className}`}
    >
      <Download size={16} aria-hidden="true" />
      {t('install.button')}
    </button>
  );
}
