'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { AwardsCard, ChatterboxCard, OverviewCard } from '@/components/cards';
import { CardScopeContext } from '@/components/cards/scope';
import { sampleStats } from '@/lib/sample';

/**
 * The link-preview image (1200x630) is a screenshot of this frame, taken by scripts/make-og.mjs.
 * Not linked from the app, and removed from builds made on Vercel.
 */
const DECORATIVE = { kind: 'decorative' } as const;
const identity = (name: string) => name;

// Cards 1, 2 and 7, fanned. `left` is the card's unscaled box inside the 560 px wide right column.
const FAN = [
  { Card: OverviewCard, left: -40, rotate: -8, z: 1 },
  { Card: AwardsCard, left: 180, rotate: 8, z: 2 },
  { Card: ChatterboxCard, left: 70, rotate: 0, z: 3 },
];

export default function OgCheck() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div
      data-og-frame
      data-theme="dark"
      {...(ready ? { 'data-og-ready': '' } : {})}
      className="fixed left-0 top-0 z-[9999] h-[630px] w-[1200px] overflow-hidden bg-[var(--c-bg)] text-[color:var(--c-ink)]"
    >
      <div className="absolute left-16 top-[72px] flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- local logo, captured as is */}
        <img src="/icons/icon.svg" alt="" width={56} height={56} />
        <span className="font-display text-[28px]">Chat Wrapped</span>
      </div>
      <h1 className="font-display absolute left-16 top-[190px] text-[64px] leading-[1.05] tracking-[-0.01em]">
        <span className="block whitespace-nowrap">Your group chat,</span>
        <span className="block text-[color:var(--c-a1)]">Wrapped.</span>
      </h1>
      <p className="absolute left-16 top-[400px] w-[500px] text-[26px] leading-[1.35] text-[color:var(--c-mut)]">
        Shareable cards, made on your phone. Nothing uploaded.
      </p>
      <div className="absolute right-0 top-0 h-[630px] w-[560px]">
        <CardScopeContext.Provider value={DECORATIVE}>
          {FAN.map(({ Card, left, rotate, z }) => (
            <div
              key={z}
              className="absolute top-[65px]"
              style={{ left, zIndex: z, transform: `rotate(${rotate}deg) scale(0.86)` } as CSSProperties}
            >
              <Card stats={sampleStats} nameOf={identity} />
            </div>
          ))}
        </CardScopeContext.Provider>
      </div>
    </div>
  );
}
