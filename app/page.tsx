'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CardSkeleton } from '@/components/CardSkeleton';
import { ErrorHelp } from '@/components/ErrorHelp';
import { ExportGuide } from '@/components/landing/ExportGuide';
import { LandingHero, ProgressCard } from '@/components/landing';
import { count } from '@/lib/count';
import { useT } from '@/lib/i18n/I18nProvider';
import { updateSettings, useSettings } from '@/lib/settings';
import { useBackButton } from '@/lib/useBackButton';
import { useWrapped } from '@/lib/useWrapped';
import type { AnonymizeMode, DateRange } from '@/lib/types';
import type { WrapOptions } from '@/types/chat';

const loadResultsView = () => import('@/components/results/ResultsView').then((m) => m.ResultsView);

const ResultsView = dynamic(loadResultsView, {
  // Padding (not the skeleton's margin) keeps <body> from moving when the real page replaces this placeholder.
  loading: () => (
    <div className="min-h-screen pt-px">
      <CardSkeleton count={3} format="post" visible />
    </div>
  ),
});

export default function Page() {
  const wrapped = useWrapped();
  const settings = useSettings();
  const { t } = useT();
  const [dateRange, setDateRange] = useState<DateRange>('latest-year');
  const sentMode = useRef<AnonymizeMode | null>(null);
  const { loadFile, loadSample, setAnonymize, setRange, status } = wrapped;

  const options = useMemo<WrapOptions>(
    () => ({ dateRange, anonymizeMode: settings.hideNames, cardTheme: settings.theme, cardFormat: settings.format }),
    [dateRange, settings.hideNames, settings.theme, settings.format],
  );

  useEffect(() => count('visit'), []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [status]);

  useEffect(() => {
    if (status !== 'idle') void loadResultsView();
  }, [status]);

  useEffect(() => {
    if (status === 'ready' && sentMode.current !== null && sentMode.current !== settings.hideNames) {
      sentMode.current = settings.hideNames;
      setAnonymize(settings.hideNames);
    }
  }, [settings.hideNames, status, setAnonymize]);

  // Only cards made from a real file (they come with a report) are worth asking about; the sample is one tap away.
  useBackButton(status !== 'idle', () => {
    const wouldLoseCards = status === 'ready' && wrapped.report !== null;
    if (!wouldLoseCards || window.confirm(t('results.leaveConfirm'))) wrapped.reset();
  });

  const startFile = (file: File) => {
    sentMode.current = options.anonymizeMode;
    loadFile(file, options);
  };

  const startSample = () => {
    sentMode.current = options.anonymizeMode;
    loadSample(options);
  };

  const onOptionsChange = (next: WrapOptions) => {
    if (next.dateRange !== options.dateRange) {
      setDateRange(next.dateRange);
      setRange(next.dateRange);
    }
    updateSettings({ theme: next.cardTheme, format: next.cardFormat, hideNames: next.anonymizeMode });
  };

  const theme = status !== 'idle' && settings.theme !== 'dark' ? settings.theme : undefined;

  return (
    <div data-theme={theme}>
      {status === 'idle' && <LandingHero onFile={startFile} onSample={startSample} />}
      {status === 'parsing' && (
        <main className="flex min-h-screen flex-col items-center gap-8 p-5 pt-16">
          <ProgressCard pct={wrapped.pct} count={wrapped.count} phase={wrapped.phase} onCancel={wrapped.cancel} />
          <div className="w-full max-w-[1200px]">
            <CardSkeleton count={3} format={options.cardFormat} visible={wrapped.phase === 'crunching'} />
          </div>
        </main>
      )}
      {status === 'error' && (
        <main className="flex min-h-screen flex-col items-center gap-10 p-5 pt-16">
          <div className="text-center">
            <ErrorHelp code={wrapped.errorCode ?? 'unknown'} onRetry={wrapped.reset} onSample={startSample} />
          </div>
          <ExportGuide id="export-guide" headingLevel={2} />
        </main>
      )}
      {status === 'ready' && wrapped.stats && (
        <ResultsView
          stats={wrapped.stats}
          options={options}
          onOptionsChange={onOptionsChange}
          onBack={wrapped.reset}
          pending={wrapped.pending}
          version={wrapped.version}
          report={wrapped.report}
          person={wrapped.person}
          onPersonChange={wrapped.setPerson}
          onDateOrderChange={wrapped.setDateOrder}
        />
      )}
    </div>
  );
}
