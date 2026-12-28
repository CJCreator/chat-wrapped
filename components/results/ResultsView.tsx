'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, Lock, Play, SlidersHorizontal, UserPlus } from 'lucide-react';
import { CARDS, CARD_TITLES, PERSONAL_CARD_NO, PERSONAL_CARD_TITLE, PersonalCard } from '@/components/cards';
import { LanguageToggle } from '@/components/LanguageToggle';
import { TopBar } from '@/components/TopBar';
import { button } from '@/components/ui/button';
import { VerifyNote } from '@/components/VerifyNote';
import { accentVars } from '@/lib/color';
import { downloadAll, shareAll, type CardJob, type OnProgress } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import { useShareLoop } from '@/lib/shareLoop';
import { useDeck } from '@/lib/useDeck';
import { useDeckMotion } from '@/lib/useDeckMotion';
import { REDUCED_MOTION, useMediaQuery, WIDE } from '@/lib/useMediaQuery';
import type { WrapOptions } from '@/types/chat';
import type { ChatStatsView, CoverOptions, DateOrder, ParseReport } from '@/lib/types';
import { BulkButtons, type BulkProgress } from './BulkButtons';
import { CardBlock } from './CardBlock';
import { CardDots } from './CardDots';
import { CustomizePanel, type CustomizeProps } from './CustomizePanel';
import { CustomizeSheet } from './CustomizeSheet';
import { COLUMNS, DECK, HEADER, PAGE } from './layout';
import { NamesHint } from './NamesHint';
import { ParseSummary } from './ParseSummary';
import { PeoplePicker } from './PeoplePicker';
import { ShareToast } from './ShareToast';
import { Snackbar, type Notice } from './Snackbar';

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

/** How long "Saved" stays up. Problems and next steps stay until something changes. */
const DONE_MS = 5000;

export function ResultsView({
  stats, options, onOptionsChange, onBack, pending, version, report, person, onPersonChange, onDateOrderChange,
}: ResultsViewProps) {
  const { t } = useT();
  const deck = useDeck(stats);
  const loop = useShareLoop();
  const [exporting, setExporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [bulk, setBulk] = useState<'shared' | 'saved' | 'exportFailed' | null>(null);
  const [progress, setProgress] = useState<BulkProgress | null>(null);
  const [readyDeck, setReadyDeck] = useState('');
  const [cover, setCover] = useState<CoverOptions>(EMPTY_COVER);
  const [coverRev, setCoverRev] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery(WIDE);
  const panelTitleId = useId();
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

  // Beside the cards the panel scrolls on its own, so bring your card up from below its edge.
  const showsYou = personalEntry !== undefined;
  useEffect(() => {
    if (!showsYou || !wide) return;
    const calm = window.matchMedia(REDUCED_MOTION).matches;
    document.querySelector(`[data-card-slot="${PERSONAL_CARD_NO}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [showsYou, wide]);

  const beforeReorder = useDeckMotion(scrollerRef, gridEntries.map((entry) => entry.n).join());

  useEffect(() => {
    if (loop.toastOpen || (bulk !== 'shared' && bulk !== 'saved')) return;
    const timer = setTimeout(() => setBulk(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [bulk, loop.toastOpen]);

  const exportAll = async (
    action: BulkProgress['action'],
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
    setBulk(null);
    try {
      const outcome = await run(jobs, `chat-wrapped-${options.cardFormat}.zip`, (done, total) => setProgress({ action, done, total }));
      if (outcome === 'ready') {
        setReadyDeck(deckKey);
      } else if (outcome !== 'cancelled') {
        setReadyDeck('');
        setBulk(outcome === 'shared' ? 'shared' : 'saved');
        loop.notify(outcome);
      }
    } catch {
      setBulk('exportFailed');
    } finally {
      setProgress(null);
      setExporting(false);
    }
  };

  const handleShare = () => exportAll('share', (cards, zipName, onProgress) => shareAll(cards, zipName, onProgress, shareReady));
  const handleDownload = () => exportAll('download', downloadAll);
  const message = count === 0 ? 'pickOne' : shareReady && !exporting ? 'shareReady' : bulk;
  const notice: Notice | null = message && { text: t(`results.${message}`), failed: message === 'exportFailed' || message === 'pickOne' };
  const bulkProps = {
    disabled: locked, count, all: allIncluded, progress, shareReady, onShare: handleShare, onDownload: handleDownload,
  };
  const customize: CustomizeProps = {
    options,
    onChange: onOptionsChange,
    disabled: locked,
    onReset: deck.reset,
    onUndoReset: deck.undoReset,
    cover,
    onCoverChange: changeCover,
    defaultTitle: stats.groupTitle,
    accentAdjusted: accent?.adjusted ?? false,
  };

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

  const yourCard = (
    <section aria-labelledby="who-are-you">
      <h2 id="who-are-you" className="font-display text-heading font-bold">{t('results.whoAreYou')}</h2>
      <div className="mt-1">
        <PeoplePicker people={stats.people} selected={person} disabled={locked} onSelect={onPersonChange} />
      </div>
      {personalEntry && (
        <div className={`mt-4 transition-opacity motion-reduce:transition-none sm:max-w-[25rem] ${pending ? 'opacity-40' : ''}`}>
          <CardBlock {...blockProps(PERSONAL_CARD_NO, PERSONAL_CARD_TITLE)} shareLabel={t('results.shareMine')}>
            <PersonalCard stats={stats} nameOf={identity} format={options.cardFormat} cover={cover} />
          </CardBlock>
        </div>
      )}
    </section>
  );

  return (
    <>
      <TopBar>
        <button type="button" onClick={onBack} className={`${button('ghost')} px-3`}>
          <ArrowLeft size={18} aria-hidden="true" className="shrink-0" />
          {t('results.startOver')}
        </button>
        <div className="flex items-center gap-2">
          <LanguageToggle className="hidden sm:block" />
          <button type="button" disabled={locked} onClick={() => setSheetOpen(true)} className={`${button('outline')} lg:hidden`}>
            <SlidersHorizontal size={16} aria-hidden="true" className="shrink-0" />
            {t('results.customize')}
          </button>
          <BulkButtons {...bulkProps} size="md" className="hidden sm:flex" />
        </div>
      </TopBar>

      <main id="main" className="min-h-screen overflow-x-clip pb-32 sm:pb-16">
        <div className={PAGE}>
          <div className={COLUMNS}>
            <div className="min-w-0">
              <header className={HEADER}>
                <div className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-accent-ink">
                  <Lock size={14} aria-hidden="true" className="shrink-0" />
                  {t('results.parsedLocally')}
                </div>
                <h1 dir="auto" className="mt-1 line-clamp-2 font-display text-title font-bold wrap-anywhere text-balance">{title}</h1>
                <p className="mt-1.5 font-medium tabular-nums">{stats.rangeLabel}</p>
                {report && <ParseSummary report={report} pending={pending} onDateOrderChange={onDateOrderChange} />}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={locked || count === 0}
                    aria-describedby={count === 0 ? 'story-empty' : undefined}
                    onClick={() => setStoryOpen(true)}
                    className={button('secondary')}
                  >
                    <Play size={16} aria-hidden="true" className="shrink-0 fill-accent-ink text-accent-ink" />
                    {t('results.playStory')}
                  </button>
                  {loop.inviteVisible && (
                    <button type="button" onClick={loop.open} className={button('ghost')}>
                      <UserPlus size={16} aria-hidden="true" className="shrink-0" />
                      {t('results.inviteFriends')}
                    </button>
                  )}
                </div>
                {count === 0 && <p id="story-empty" className="sr-only">{t('results.storyEmpty')}</p>}
                <div className="mt-4 empty:hidden">
                  <NamesHint
                    mode={options.anonymizeMode}
                    disabled={locked}
                    onUseFirstNames={() => onOptionsChange({ ...options, anonymizeMode: 'first' })}
                  />
                </div>
              </header>

              <div className="relative">
                {pending && (
                  <p role="status" className="pointer-events-none absolute inset-x-0 top-8 z-10 mx-auto w-fit rounded-control border border-line-strong bg-raised px-4 py-2 text-sm font-semibold shadow-pop">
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
                  className={`${DECK} rounded-card transition-opacity motion-reduce:transition-none ${pending ? 'opacity-40' : ''}`}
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
                          onMove: (dir) => {
                            beforeReorder();
                            deck.move(entry.n, dir);
                          },
                        }}
                      >
                        <Card stats={stats} nameOf={identity} format={options.cardFormat} cover={cover} />
                      </CardBlock>
                    );
                  })}
                </div>
                <CardDots scrollerRef={scrollerRef} titles={gridEntries.map((entry) => CARD_TITLES[entry.n - 1])} />
              </div>
              {!wide && <div className="mt-8">{yourCard}</div>}
            </div>

            {wide && (
              <aside
                aria-labelledby={panelTitleId}
                className="sticky top-[5.5rem] mt-10 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-panel border border-line bg-surface p-5 shadow-panel"
              >
                <CustomizePanel {...customize} titleId={panelTitleId} />
                <div className="mt-2 border-t border-line pt-5">{yourCard}</div>
              </aside>
            )}
          </div>

          <footer className="mt-12 border-t border-line pt-6">
            <VerifyNote />
          </footer>
        </div>
      </main>

      <div
        data-action-bar
        inert={sheetOpen}
        className="fixed inset-x-0 bottom-0 z-dock border-t border-line bg-canvas px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:hidden"
      >
        <BulkButtons {...bulkProps} size="lg" className="" />
      </div>

      {!wide && <CustomizeSheet {...customize} open={sheetOpen} onClose={() => setSheetOpen(false)} />}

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
      <Snackbar notice={loop.toastOpen ? null : notice} />
      <ShareToast open={loop.toastOpen} notice={notice} onClose={loop.close} />
    </>
  );
}
