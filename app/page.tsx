'use client';

import { useEffect, useState } from 'react';
import { ExportGuideModal, LandingHero, ProgressCard } from '@/components/landing';
import { ResultsView } from '@/components/results/ResultsView';
import { useWrapped } from '@/lib/useWrapped';
import type { WrapOptions } from '@/types/chat';

const DEFAULT_OPTIONS: WrapOptions = {
  dateRange: 'latest-year',
  anonymizeMode: 'off',
  cardTheme: 'dark',
  cardFormat: 'post',
};

export default function Page() {
  const wrapped = useWrapped();
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [wrapped.status]);

  const onOptionsChange =(next: WrapOptions) => {
    if (next.dateRange !== options.dateRange) wrapped.setRange(next.dateRange);
    if (next.anonymizeMode !== options.anonymizeMode) wrapped.setAnonymize(next.anonymizeMode);
    setOptions(next);
  };

  const showLanding = wrapped.status === 'idle';

  return (
    <div data-theme={options.cardTheme === 'dark' ? undefined : options.cardTheme}>
      {showLanding && (
        <LandingHero
          onFile={(file) => wrapped.loadFile(file, options)}
          onSample={() => wrapped.loadSample(options)}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}
      {wrapped.status === 'parsing' && (
        <div className="flex min-h-screen items-center justify-center p-5">
          <ProgressCard pct={wrapped.pct} count={wrapped.count} onCancel={wrapped.cancel} />
        </div>
      )}
      {wrapped.status === 'error' && (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-5 text-center">
          <p role="alert" className="max-w-[440px] text-base font-semibold text-ink">
            {wrapped.error}
          </p>
          <button
            type="button"
            onClick={wrapped.reset}
            className="rounded-[14px] bg-green px-7 py-3.5 font-semibold text-bg"
          >
            Try again
          </button>
        </div>
      )}
      {wrapped.status === 'ready' && wrapped.stats && (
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
      <ExportGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
