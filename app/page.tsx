'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ErrorHelp } from '@/components/ErrorHelp';
import { ExportGuide } from '@/components/landing/ExportGuide';
import { LandingHero } from '@/components/landing';
import { ProgressScreen } from '@/components/ProgressScreen';
import { ResultsSkeleton } from '@/components/ResultsSkeleton';
import { SkipLink } from '@/components/SkipLink';
import { TopBar } from '@/components/TopBar';
import { button } from '@/components/ui/button';
import { count } from '@/lib/count';
import { useT } from '@/lib/i18n/I18nProvider';
import { updateSettings, useSettings } from '@/lib/settings';
import { useBackButton } from '@/lib/useBackButton';
import { useWrapped } from '@/lib/useWrapped';
import type { AnonymizeMode, DateRange } from '@/lib/types';
import type { WrapOptions } from '@/types/chat';

const loadResultsView = () => import('@/components/results/ResultsView').then((m) => m.ResultsView);

const ResultsView = dynamic(loadResultsView, { loading: () => <ResultsSkeleton format="post" /> });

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
      <SkipLink />
      {status === 'idle' && <LandingHero onFile={startFile} onSample={startSample} />}
      {status === 'parsing' && (
        <ProgressScreen
          pct={wrapped.pct}
          count={wrapped.count}
          phase={wrapped.phase}
          format={options.cardFormat}
          onCancel={wrapped.cancel}
        />
      )}
      {status === 'error' && (
        <>
          <TopBar>
            <button type="button" onClick={wrapped.reset} className={`${button('ghost')} px-3`}>
              <ArrowLeft size={18} aria-hidden="true" />
              {t('results.startOver')}
            </button>
          </TopBar>
          <main id="main" className="min-h-screen">
            <h1 className="sr-only">{t('landing.brand')}</h1>
            <div className="mx-auto w-full max-w-page px-5 py-10 md:px-8 lg:py-16">
              <div className="max-w-2xl">
                <ErrorHelp code={wrapped.errorCode ?? 'unknown'} onRetry={wrapped.reset} onSample={startSample} />
              </div>
            </div>
            <ExportGuide />
          </main>
        </>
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
