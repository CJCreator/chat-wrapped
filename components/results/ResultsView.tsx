'use client';

import { useEffect, useState } from 'react';
import { CARDS } from '@/components/cards';
import { downloadAll, shareAll, type CardJob } from '@/lib/export';
import { nf } from '@/lib/format';
import type { WrapOptions } from '@/types/chat';
import type { ChatStatsView } from '@/lib/types';
import { CardBlock } from './CardBlock';
import { Controls } from './Controls';

interface ResultsViewProps {
  stats: ChatStatsView;
  options: WrapOptions;
  onOptionsChange: (next: WrapOptions) => void;
  onBack: () => void;
  pending: boolean;
  version: number;
}

const CARD_TITLES = ['Overview', 'Chatterbox', 'Night owl', 'Vibe check', 'Always on call', 'Hall of fame'];
const MESSAGE_CAP = 100_000;
const identity = (sender: string) => sender;

const bulkButton = 'min-h-11 rounded-xl px-4 text-sm font-bold transition disabled:opacity-50';

function BulkButtons({ disabled, onShare, onDownload, className }: {
  disabled: boolean; onShare: () => void; onDownload: () => void; className: string;
}) {
  return (
    <div className={className}>
      <button type="button" disabled={disabled} onClick={onShare} className={`${bulkButton} border border-line text-ink hover:bg-elev`}>
        Share all 6 cards
      </button>
      <button type="button" disabled={disabled} onClick={onDownload} className={`${bulkButton} bg-green text-bg hover:brightness-110`}>
        Download all 6 cards
      </button>
    </div>
  );
}

function CustomizeSheet({ options, onChange, disabled, onClose }: {
  options: WrapOptions; onChange: (next: WrapOptions) => void; disabled: boolean; onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-bg/70 sm:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Customize cards"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl border-t border-line bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl">Customize cards</h2>
          <button type="button" autoFocus onClick={onClose} className="min-h-11 rounded-xl bg-green px-5 text-sm font-bold text-bg">
            Done
          </button>
        </div>
        <Controls options={options} onChange={onChange} disabled={disabled} className="flex-col" />
      </div>
    </div>
  );
}

export function ResultsView({ stats, options, onOptionsChange, onBack, pending, version }: ResultsViewProps) {
  const [exporting, setExporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('');
  const locked = exporting || pending;

  const exportAll = async (action: (cards: CardJob[], zipName: string) => Promise<'shared' | 'downloaded' | 'cancelled'>) => {
    if (locked) return;
    const jobs: CardJob[] = [];
    for (let n = 1; n <= CARDS.length; n++) {
      const el = document.getElementById(`card-${n}`);
      if (!el) return;
      jobs.push({
        el,
        filename: `wrapped-${n}-${options.cardFormat}.png`,
        cacheKey: `${n}-${options.cardFormat}-${options.cardTheme}-${version}`,
      });
    }
    setExporting(true);
    setBulkStatus('');
    try {
      const outcome = await action(jobs, `chat-wrapped-${options.cardFormat}.zip`);
      if (outcome !== 'cancelled') setBulkStatus(outcome === 'shared' ? 'Shared' : 'Saved');
    } catch {
      setBulkStatus('Could not make the images. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleShare = () => exportAll(shareAll);
  const handleDownload = () => exportAll(downloadAll);

  return (
    <main className="min-h-screen bg-bg pb-32 text-ink sm:pb-16">
      <div className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:hidden">
          <button type="button" onClick={onBack} className="min-h-11 text-sm font-semibold text-mut hover:text-ink">
            &larr; Start over
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setSheetOpen(true)}
            className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink disabled:opacity-50"
          >
            Customize
          </button>
        </div>
        <div className="mx-auto hidden max-w-[1240px] flex-wrap items-end gap-x-6 gap-y-3 px-8 py-3 sm:flex">
          <button type="button" onClick={onBack} className="min-h-11 self-center text-sm font-semibold text-mut hover:text-ink">
            &larr; Start over
          </button>
          <Controls options={options} onChange={onOptionsChange} disabled={locked} className="flex-wrap items-end" />
          <BulkButtons disabled={locked} onShare={handleShare} onDownload={handleDownload} className="flex gap-3 lg:ml-auto" />
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <header className="py-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl leading-tight tracking-tight">{stats.groupTitle}</h1>
            <span className="rounded-full bg-elev px-3 py-1 text-xs font-semibold text-green">Parsed locally</span>
          </div>
          <p className="mt-2 text-sm text-mut">{stats.rangeLabel}</p>
          {options.dateRange === 'all-time' && (
            <p className="mt-1 text-xs text-mut">All time uses the newest {nf(MESSAGE_CAP)} messages.</p>
          )}
          {bulkStatus && <p role="status" className="mt-2 text-sm font-semibold text-green">{bulkStatus}</p>}
        </header>

        <div className="relative">
          {pending && (
            <p role="status" className="pointer-events-none absolute inset-x-0 top-8 z-10 text-center text-sm font-semibold text-ink">
              Updating cards…
            </p>
          )}
          <div
            data-cards-grid
            aria-busy={locked}
            data-pending={pending || undefined}
            className={`-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 transition-opacity sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:snap-start ${
              pending ? 'opacity-40' : ''
            }`}
          >
            {CARDS.map((Card, i) => (
              <CardBlock
                key={i}
                n={i + 1}
                title={CARD_TITLES[i]}
                filename={`wrapped-${i + 1}-${options.cardFormat}.png`}
                theme={options.cardTheme}
                format={options.cardFormat}
                version={version}
                pending={pending}
                busy={locked}
                onBusyChange={setExporting}
              >
                <Card stats={stats} nameOf={identity} format={options.cardFormat} />
              </CardBlock>
            ))}
          </div>
        </div>
      </div>

      <div
        data-action-bar
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <BulkButtons
          disabled={locked}
          onShare={handleShare}
          onDownload={handleDownload}
          className="grid grid-cols-2 gap-3 [&>button]:min-h-12"
        />
      </div>

      {sheetOpen && (
        <CustomizeSheet options={options} onChange={onOptionsChange} disabled={locked} onClose={() => setSheetOpen(false)} />
      )}
    </main>
  );
}
