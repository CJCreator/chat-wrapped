'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play } from 'lucide-react';
import { useT } from '@/lib/i18n/I18nProvider';
import { GuideArt } from './guideArt';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const reducedNow = () => window.matchMedia(QUERY).matches;

function Video({ src, label, reduced }: { src: string; label: string; reduced: boolean }) {
  const { t } = useT();
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => undefined);
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <>
      <video
        ref={ref}
        src={src}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="size-full object-cover"
      />
      {reduced && !playing && (
        <button
          type="button"
          onClick={() => void ref.current?.play()}
          aria-label={t('guide.playAnimation')}
          className="absolute inset-0 m-auto flex size-11 items-center justify-center rounded-full bg-green text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Play size={18} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

export function StepIllustration({
  platform,
  step,
  label,
  src,
}: {
  platform: 'ios' | 'android';
  step: 1 | 2 | 3;
  label: string;
  src?: string;
}) {
  const reduced = useSyncExternalStore(subscribe, reducedNow, () => false);
  const isVideo = src !== undefined && /\.(webm|mp4)$/i.test(src);
  const isGif = src !== undefined && /\.gif$/i.test(src) && !reduced;

  return (
    <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-xl bg-card sm:w-28">
      {isVideo ? (
        <Video src={src} label={label} reduced={reduced} />
      ) : isGif ? (
        // eslint-disable-next-line @next/next/no-img-element -- a static export has no image optimiser
        <img src={src} alt={label} className="size-full object-cover" />
      ) : (
        <div role="img" aria-label={label} className="size-full">
          <GuideArt platform={platform} step={step} />
        </div>
      )}
    </div>
  );
}
