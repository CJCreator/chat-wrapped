'use client';

import dynamic from 'next/dynamic';
import { useRef, useState, type CSSProperties } from 'react';
import { Play } from 'lucide-react';
import { CARDS, CARD_TITLES, PERSONAL_CARD_NO, PERSONAL_CARD_TITLE, PersonalCard } from '@/components/cards';
import { LanguageToggle } from '@/components/LanguageToggle';
import { VerifyNote } from '@/components/VerifyNote';
import { accentVars } from '@/lib/color';
import { downloadAll, shareAll, type CardJob, type OnProgress } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import { useShareLoop } from '@/lib/shareLoop';
import { useDeck } from '@/lib/useDeck';
import type { WrapOptions } from '@/types/chat';
import type { ChatStatsView, CoverOptions, DateOrder, ParseReport } from '@/lib/types';
import { CardBlock } from './CardBlock';
import { CardDots } from './CardDots';
import { Controls } from './Controls';
import { CoverEditor } from './CoverEditor';
import { CustomizeSheet } from './CustomizeSheet';
import { NamesHint } from './NamesHint';
import { ParseSummary } from './ParseSummary';
import { PeoplePicker } from './PeoplePicker';
import { ShareToast } from './ShareToast';

const StoryViewer = dynamic(() => import('@/components/story/StoryViewer').then((m) => m.StoryViewer), {
  // Without a boundary of its own, loading the chunk would hide the whole results page behind the skeleton.
  ssr: false,
});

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
const identity = (sender: string) => sender;

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const bulkButton = `min-h-11 min-w-0 rounded-xl px-4 text-sm font-bold transition disabled:opacity-50 motion-reduce:transition-none ${focusRing}`;

type BulkAction = 'share' | 'download';
interface BulkProgress { action: BulkAction; done: number; total: number }

function BulkButtons({ disabled, count, all, progress, shareReady, onShare, onDownload, className }: {
  disabled: boolean; count: number; all: boolean; progress: BulkProgress | null; shareReady: boolean;
  onShare: () => void; onDownload: () => void; className: string;
}) {
  const { t } = useT();
  const making = (action: BulkAction) =>
    progress?.action === action && t('results.making', { n: progress.done + 1, total: progress.total });
  return (
    <div className={className}>
      <button type="button" disabled={disabled || count === 0} onClick={onShare} className={`${bulkButton} bg-green text-bg hover:brightness-110`}>
        {making('share') || (shareReady ? t('results.shareNow') : t(all ? 'results.shareAllCount' : 'results.shareCount', { count }))}
      </button>
      <button type="button" disabled={disabled || count === 0} onClick={onDownload} className={`${bulkButton} border border-line text-ink hover:bg-elev`}>
        {making('download') || t(all ? 'results.downloadAllCount' : 'results.downloadCount', { count })}
      </button>
    </div>
  );
}

export function ResultsView({
  stats, options, onOptionsChange, onBack, pending, version, report, person, onPersonChange, onDateOrderChange,
}: ResultsViewProps) {
  const { t } = useT();
  const deck = useDeck(stats);
  const loop = useShareLoop();
  const [exporting, setExporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('');
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [readyDeck, setReadyDeck] = useState('');
  const [cover, setCover] = useState<CoverOptions>(EMPTY_COVER);
  const [coverRev, setCoverRev] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const locked = exporting || pending;

  const accent = cover.accent ? accentVars(cover.accent, options.cardTheme) : null;
  const wrapperStyle = accent ? (accent.vars as CSSProperties) : undefined;
  const title = cover.title.trim() || stats.groupTitle;
  // Blocks and bulk exports key their PNGs on the cover plus their own headline; only the story needs the combined counter.
  const storyRevision = coverRev + deck.contentRev;

  const gridEntries = deck.entries.filter((entry) => entry.n !== PERSONAL_CARD_NO);
  const personalEntry = deck.entries.find((entry) => entry.n === PERSONAL_CARD_NO);
  const count = deck.included.length;
  const allIncluded = deck.entries.every((entry) => entry.skipped || entry.included);
  const cacheKey = (n: number) =>
    `${n}-${options.cardFormat}-${options.cardTheme}-${version}-${coverRev}-${deck.headlines.get(n) ?? ''}`;
  const deckKey = deck.included.map(cacheKey).join('|');
  // The cards for exactly this deck are made and only need a fresh tap to share. Any change to the deck undoes that.
  const shareReady = readyDeck !== '' && readyDeck === deckKey;

  const changeCover = (next: CoverOptions) => {
    setCover(next);
    setCoverRev((r) => r + 1);
  };

  const resetAll = () => {
    deck.reset();
    setBulkStatus(t('results.resetDone'));
  };

  const exportAll = async (
    action: BulkAction,
    run: (cards: CardJob[], zipName: string, onProgress: OnProgress) => ReturnType<typeof shareAll>,
  ) => {
    if (locked) return;
    const jobs: CardJob[] = [];
    for (const n of deck.included) {
      const el = document.getElementById(`card-${n}`);
      if (!el) continue;
      jobs.push({
        el,
        filename: `wrapped-${n}-${options.cardFormat}.png`,
        cacheKey: cacheKey(n),
      });
    }
    if (jobs.length === 0) return;
    setExporting(true);
    setBulkStatus('');
    try {
      const outcome = await run(jobs, `chat-wrapped-${options.cardFormat}.zip`, (done, total) => setProgress({ action, done, total }));
      if (outcome === 'ready') {
        setReadyDeck(deckKey);
      } else if (outcome !== 'cancelled') {
        setReadyDeck('');
        setBulkStatus(t(outcome === 'shared' ? 'results.shared' : 'results.saved'));
        loop.notify(outcome);
      }
    } catch {
      setBulkStatus(t('results.exportFailed'));
    } finally {
      setProgress(null);
      setExporting(false);
    }
  };

  const handleShare = () => exportAll('share', (cards, zipName, onProgress) => shareAll(cards, zipName, onProgress, shareReady));
  const handleDownload = () => exportAll('download', downloadAll);
  const statusLine = count === 0 ? t('results.pickOne') : shareReady && !exporting ? t('results.shareReady') : bulkStatus;

  const blockProps = (n: number, cardTitle: string) => {
    const entry = deck.entries.find((e) => e.n === n);
    return {
      n,
      title: cardTitle,
      filename: `wrapped-${n}-${options.cardFormat}.png`,
      theme: options.cardTheme,
      format: options.cardFormat,
      version,
      revision: coverRev,
      hidden: entry?.hidden ?? false,
      skipped: entry?.skipped ?? false,
      onHiddenChange: (hide: boolean) => deck.setHidden(n, hide),
      headline: deck.headlines.get(n),
      onHeadlineChange: (text: string | null) => deck.setHeadline(n, text),
      positionLabel: deck.positionLabel(n),
      onExported: loop.notify,
      wrapperStyle,
      pending,
      busy: locked,
      onBusyChange: setExporting,
    };
  };

  return (
    <main className="min-h-screen bg-bg pb-32 text-ink sm:pb-16">
      <div className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-2 px-4 sm:hidden">
          <button type="button" onClick={onBack} className={`min-h-11 min-w-0 text-sm font-semibold text-mut hover:text-ink ${focusRing}`}>
            {t('results.startOver')}
          </button>
          <LanguageToggle />
          <button
            type="button"
            disabled={locked}
            onClick={() => setSheetOpen(true)}
            className={`min-h-11 min-w-0 rounded-xl border border-line px-4 text-sm font-semibold text-ink disabled:opacity-50 ${focusRing}`}
          >
            {t('results.customize')}
          </button>
        </div>
        <div className="mx-auto hidden max-w-[1240px] flex-wrap items-end gap-x-6 gap-y-3 px-8 py-3 sm:flex">
          <button type="button" onClick={onBack} className={`min-h-11 self-center text-sm font-semibold text-mut hover:text-ink ${focusRing}`}>
            {t('results.startOver')}
          </button>
          <Controls options={options} onChange={onOptionsChange} disabled={locked} className="flex-wrap items-end" />
          <button
            type="button"
            aria-label={t('results.resetLabel')}
            disabled={locked}
            onClick={resetAll}
            className={`min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-elev disabled:opacity-50 ${focusRing}`}
          >
            {t('results.reset')}
          </button>
          <LanguageToggle className="self-center" />
          <BulkButtons
            disabled={locked}
            count={count}
            all={allIncluded}
            progress={progress}
            shareReady={shareReady}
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
            <span className="rounded-full bg-elev px-3 py-1 text-xs font-semibold text-green">{t('results.parsedLocally')}</span>
          </div>
          <p className="mt-2 text-sm text-mut">{stats.rangeLabel}</p>
          {report && <ParseSummary report={report} pending={pending} onDateOrderChange={onDateOrderChange} />}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={locked || count === 0}
              aria-describedby={count === 0 ? 'story-empty' : undefined}
              onClick={() => setStoryOpen(true)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-green px-5 text-sm font-bold text-bg hover:brightness-110 disabled:opacity-50 ${focusRing}`}
            >
              <Play aria-hidden className="size-4 fill-current" />
              {t('results.playStory')}
            </button>
            {loop.inviteVisible && (
              <button
                type="button"
                onClick={loop.open}
                className={`min-h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-elev ${focusRing}`}
              >
                {t('results.inviteFriends')}
              </button>
            )}
          </div>
          {count === 0 && <p id="story-empty" className="sr-only">{t('results.storyEmpty')}</p>}
          <NamesHint
            mode={options.anonymizeMode}
            disabled={locked}
            onUseFirstNames={() => onOptionsChange({ ...options, anonymizeMode: 'first' })}
          />
          {statusLine && <p role="status" className="mt-2 text-sm font-semibold text-green">{statusLine}</p>}
          <button
            type="button"
            aria-expanded={coverOpen}
            aria-controls="cover-editor"
            onClick={() => setCoverOpen((open) => !open)}
            className={`mt-4 min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-elev ${focusRing}`}
          >
            {t('results.editCover')}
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
              {t('results.updating')}
            </p>
          )}
          <div
            ref={scrollerRef}
            data-cards-grid
            role="region"
            aria-label={t('results.cards')}
            tabIndex={0}
            aria-busy={locked}
            data-pending={pending || undefined}
            className={`relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:scroll-px-0 transition-opacity motion-reduce:transition-none sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:snap-start ${focusRing} ${
              pending ? 'opacity-40' : ''
            }`}
          >
            {gridEntries.map((entry) => {
              const Card = CARDS[entry.n - 1];
              return (
                <CardBlock
                  key={entry.n}
                  {...blockProps(entry.n, CARD_TITLES[entry.n - 1])}
                  move={{
                    canUp: deck.canMove(entry.n, -1),
                    canDown: deck.canMove(entry.n, 1),
                    onMove: (dir) => deck.move(entry.n, dir),
                  }}
                >
                  <Card stats={stats} nameOf={identity} format={options.cardFormat} cover={cover} />
                </CardBlock>
              );
            })}
          </div>
          <CardDots scrollerRef={scrollerRef} titles={gridEntries.map((entry) => CARD_TITLES[entry.n - 1])} />
        </div>

        <section aria-labelledby="who-are-you" className="mt-12">
          <h2 id="who-are-you" className="font-display text-2xl">{t('results.whoAreYou')}</h2>
          <div className="mt-3">
            <PeoplePicker people={stats.people} selected={person} disabled={locked} onSelect={onPersonChange} />
          </div>
          {personalEntry && (
            <div className={`mt-6 transition-opacity motion-reduce:transition-none sm:grid sm:grid-cols-3 sm:gap-8 ${pending ? 'opacity-40' : ''}`}>
              <CardBlock {...blockProps(PERSONAL_CARD_NO, PERSONAL_CARD_TITLE)} shareLabel={t('results.shareMine')}>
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
        inert={sheetOpen}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <BulkButtons
          disabled={locked}
          count={count}
          all={allIncluded}
          progress={progress}
          shareReady={shareReady}
          onShare={handleShare}
          onDownload={handleDownload}
          className="grid grid-cols-2 gap-3 [&>button]:min-h-12"
        />
      </div>

      <CustomizeSheet
        open={sheetOpen}
        options={options}
        disabled={locked}
        onChange={onOptionsChange}
        onReset={resetAll}
        onClose={() => setSheetOpen(false)}
      />

      {storyOpen && (
        <StoryViewer
          stats={stats}
          cards={deck.included}
          theme={options.cardTheme}
          wrapperStyle={wrapperStyle}
          cover={cover}
          headlines={deck.headlines}
          version={version}
          revision={storyRevision}
          onClose={() => setStoryOpen(false)}
          onExported={loop.notify}
        />
      )}

      <p data-deck-announcer role="status" className="sr-only">{deck.announcement}</p>
      <ShareToast open={loop.toastOpen} onClose={loop.close} />
    </main>
  );
}
