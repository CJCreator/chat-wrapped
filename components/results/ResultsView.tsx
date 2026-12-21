'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { CARDS, CARD_TITLES, PERSONAL_CARD_NO, PERSONAL_CARD_TITLE, PersonalCard } from '@/components/cards';
import { VerifyNote } from '@/components/VerifyNote';
import { accentVars } from '@/lib/color';
import { downloadAll, shareAll, type CardJob } from '@/lib/export';
import { cardHasContent, nf } from '@/lib/format';
import type { WrapOptions } from '@/types/chat';
import type { ChatStatsView, CoverOptions, DateOrder, ParseReport } from '@/lib/types';
import { CardBlock } from './CardBlock';
import { Controls } from './Controls';
import { CoverEditor } from './CoverEditor';
import { ParseSummary } from './ParseSummary';
import { PeoplePicker } from './PeoplePicker';

interface ResultsViewProps {
  stats: ChatStatsView;
  options: WrapOptions;
  onOptionsChange: (next: WrapOptions) => void;
  onBack: () => void;
  pending: boolean;
  version: number;
  report: ParseReport | null;
  person: number | null;
  onPersonChange: (id: number | null) => void;
  onDateOrderChange: (order: DateOrder) => void;
}

const EMPTY_COVER: CoverOptions = { title: '', photo: null, accent: null };
const MESSAGE_CAP = 100_000;
const identity = (sender: string) => sender;

const focusRing = 'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const bulkButton = `min-h-11 rounded-xl px-4 text-sm font-bold transition disabled:opacity-50 ${focusRing}`;

function bulkLabel(verb: 'Share' | 'Download', count: number, all: boolean) {
  return `${verb}${all ? ' all' : ''} ${count} card${count === 1 ? '' : 's'}`;
}

function BulkButtons({ disabled, count, all, onShare, onDownload, className }: {
  disabled: boolean; count: number; all: boolean; onShare: () => void; onDownload: () => void; className: string;
}) {
  return (
    <div className={className}>
      <button type="button" disabled={disabled || count === 0} onClick={onShare} className={`${bulkButton} border border-line text-ink hover:bg-elev`}>
        {bulkLabel('Share', count, all)}
      </button>
      <button type="button" disabled={disabled || count === 0} onClick={onDownload} className={`${bulkButton} bg-green text-bg hover:brightness-110`}>
        {bulkLabel('Download', count, all)}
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
          <button type="button" autoFocus onClick={onClose} className={`min-h-11 rounded-xl bg-green px-5 text-sm font-bold text-bg ${focusRing}`}>
            Done
          </button>
        </div>
        <Controls options={options} onChange={onChange} disabled={disabled} className="flex-col" />
      </div>
    </div>
  );
}

export function ResultsView({
  stats, options, onOptionsChange, onBack, pending, version, report, person, onPersonChange, onDateOrderChange,
}: ResultsViewProps) {
  const [exporting, setExporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('');
  const [cover, setCover] = useState<CoverOptions>(EMPTY_COVER);
  const [coverRev, setCoverRev] = useState(0);
  const [overrides, setOverrides] = useState<ReadonlyMap<number, boolean>>(new Map());
  const locked = exporting || pending;

  const accent = cover.accent ? accentVars(cover.accent, options.cardTheme) : null;
  const wrapperStyle = accent ? (accent.vars as CSSProperties) : undefined;
  const title = cover.title.trim() || stats.groupTitle;

  const personalShown = stats.personal !== null;
  const rendered = [...CARDS.map((_, i) => i + 1), ...(personalShown ? [PERSONAL_CARD_NO] : [])];
  const isIncluded = (n: number) => overrides.get(n) ?? cardHasContent(n, stats);
  const includedCards = rendered.filter(isIncluded);
  const allIncluded = includedCards.length === rendered.length;
  const setIncluded = (n: number, value: boolean) => setOverrides((prev) => new Map(prev).set(n, value));

  const changeCover = (next: CoverOptions) => {
    setCover(next);
    setCoverRev((r) => r + 1);
  };

  const exportAll = async (action: (cards: CardJob[], zipName: string) => Promise<'shared' | 'downloaded' | 'cancelled'>) => {
    if (locked) return;
    const jobs: CardJob[] = [];
    for (const n of includedCards) {
      const el = document.getElementById(`card-${n}`);
      if (!el) continue;
      jobs.push({
        el,
        filename: `wrapped-${n}-${options.cardFormat}.png`,
        cacheKey: `${n}-${options.cardFormat}-${options.cardTheme}-${version}-${coverRev}`,
      });
    }
    if (jobs.length === 0) return;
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
  const statusLine = includedCards.length === 0 ? 'Pick at least one card.' : bulkStatus;

  const blockProps = (n: number, cardTitle: string) => ({
    n,
    title: cardTitle,
    filename: `wrapped-${n}-${options.cardFormat}.png`,
    theme: options.cardTheme,
    format: options.cardFormat,
    version,
    revision: coverRev,
    included: isIncluded(n),
    onIncludedChange: (value: boolean) => setIncluded(n, value),
    wrapperStyle,
    pending,
    busy: locked,
    onBusyChange: setExporting,
  });

  return (
    <main className="min-h-screen bg-bg pb-32 text-ink sm:pb-16">
      <div className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between px-4 sm:hidden">
          <button type="button" onClick={onBack} className={`min-h-11 text-sm font-semibold text-mut hover:text-ink ${focusRing}`}>
            &larr; Start over
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setSheetOpen(true)}
            className={`min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink disabled:opacity-50 ${focusRing}`}
          >
            Customize
          </button>
        </div>
        <div className="mx-auto hidden max-w-[1240px] flex-wrap items-end gap-x-6 gap-y-3 px-8 py-3 sm:flex">
          <button type="button" onClick={onBack} className={`min-h-11 self-center text-sm font-semibold text-mut hover:text-ink ${focusRing}`}>
            &larr; Start over
          </button>
          <Controls options={options} onChange={onOptionsChange} disabled={locked} className="flex-wrap items-end" />
          <BulkButtons
            disabled={locked}
            count={includedCards.length}
            all={allIncluded}
            onShare={handleShare}
            onDownload={handleDownload}
            className="flex gap-3 lg:ml-auto"
          />
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <header className="py-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl leading-tight tracking-tight">{title}</h1>
            <span className="rounded-full bg-elev px-3 py-1 text-xs font-semibold text-green">Parsed locally</span>
          </div>
          <p className="mt-2 text-sm text-mut">{stats.rangeLabel}</p>
          {report && <ParseSummary report={report} pending={pending} onDateOrderChange={onDateOrderChange} />}
          {options.dateRange === 'all-time' && (
            <p className="mt-1 text-xs text-mut">All time uses the newest {nf(MESSAGE_CAP)} messages.</p>
          )}
          {statusLine && <p role="status" className="mt-2 text-sm font-semibold text-green">{statusLine}</p>}
          <button
            type="button"
            aria-expanded={coverOpen}
            aria-controls="cover-editor"
            onClick={() => setCoverOpen((open) => !open)}
            className={`mt-4 min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-elev ${focusRing}`}
          >
            Edit cover card
          </button>
          {coverOpen && (
            <div id="cover-editor" className="mt-3">
              <CoverEditor
                cover={cover}
                theme={options.cardTheme}
                masked={options.anonymizeMode === 'mask'}
                defaultTitle={stats.groupTitle}
                disabled={locked}
                adjusted={accent?.adjusted ?? false}
                onChange={changeCover}
              />
            </div>
          )}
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
            className={`relative -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 transition-opacity sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:snap-start ${
              pending ? 'opacity-40' : ''
            }`}
          >
            {CARDS.map((Card, i) => (
              <CardBlock key={i} {...blockProps(i + 1, CARD_TITLES[i])}>
                <Card stats={stats} nameOf={identity} format={options.cardFormat} cover={cover} />
              </CardBlock>
            ))}
          </div>
        </div>

        <section aria-labelledby="who-are-you" className="mt-12">
          <h2 id="who-are-you" className="font-display text-2xl">Who are you?</h2>
          <div className="mt-3">
            <PeoplePicker people={stats.people} selected={person} disabled={locked} onSelect={onPersonChange} />
          </div>
          {personalShown && (
            <div className={`mt-6 transition-opacity sm:grid sm:grid-cols-3 sm:gap-8 ${pending ? 'opacity-40' : ''}`}>
              <CardBlock {...blockProps(PERSONAL_CARD_NO, PERSONAL_CARD_TITLE)} shareLabel="Share my card">
                <PersonalCard stats={stats} nameOf={identity} format={options.cardFormat} cover={cover} />
              </CardBlock>
            </div>
          )}
        </section>

        <div className="mt-12">
          <VerifyNote />
        </div>
      </div>

      <div
        data-action-bar
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <BulkButtons
          disabled={locked}
          count={includedCards.length}
          all={allIncluded}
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
