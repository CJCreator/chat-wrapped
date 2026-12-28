'use client';

import { Download, LoaderCircle, Share2 } from 'lucide-react';
import { button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';

export interface BulkProgress { action: 'share' | 'download'; done: number; total: number }

interface BulkButtonsProps {
  disabled: boolean;
  count: number;
  all: boolean;
  progress: BulkProgress | null;
  shareReady: boolean;
  onShare: () => void;
  onDownload: () => void;
  size: 'md' | 'lg';
  className: string;
}

/** Share all is the one green button on the page. While images are being made, it fills up as they finish. */
export function BulkButtons({ disabled, count, all, progress, shareReady, onShare, onDownload, size, className }: BulkButtonsProps) {
  const { t } = useT();
  const off = disabled || count === 0;
  const making = progress && t('results.making', { n: progress.done + 1, total: progress.total });
  const download = t(all ? 'results.downloadAllCount' : 'results.downloadCount', { count });
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" title={download} disabled={off} onClick={onDownload} className={button('outline', size === 'lg' ? 'iconLg' : 'icon')}>
        {progress?.action === 'download'
          ? <LoaderCircle size={20} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          : <Download size={20} aria-hidden="true" />}
        <span className="sr-only">{download}</span>
      </button>
      <button
        type="button"
        disabled={off}
        onClick={onShare}
        className={`${button('primary', size)} min-w-0 flex-1 overflow-hidden sm:min-w-44 sm:whitespace-nowrap ${progress ? 'opacity-100!' : ''}`}
      >
        {progress && (
          <span
            aria-hidden="true"
            className="absolute inset-0 origin-left bg-accent-hover transition-transform duration-300 ease-glide motion-reduce:transition-none"
            style={{ transform: `scaleX(${progress.done / progress.total})` }}
          />
        )}
        <span className="relative inline-flex items-center gap-2 tabular-nums">
          {!making && <Share2 size={18} aria-hidden="true" className="shrink-0" />}
          {making || (shareReady ? t('results.shareNow') : t(all ? 'results.shareAllCount' : 'results.shareCount', { count }))}
        </span>
      </button>
    </div>
  );
}
