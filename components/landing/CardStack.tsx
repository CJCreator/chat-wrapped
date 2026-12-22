'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { cardComponent } from '@/components/cards';
import { CardScopeContext } from '@/components/cards/scope';
import { CARD_W, POST_H } from '@/lib/format';
import { useT } from '@/lib/i18n/I18nProvider';
import { sampleStats } from '@/lib/sample';

const CARD_NUMBERS = [1, 2, 7] as const;
const SCOPE = { kind: 'decorative' } as const;
const ROTATE_MS = 4000;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/** Front, right and left slots, in the order of (i - front + 3) % 3. Offsets are in scaled card widths. */
const SLOTS = [
  { x: 0, rotate: 0, z: 3 },
  { x: 18, rotate: 7, z: 2 },
  { x: -18, rotate: -7, z: 1 },
] as const;

const identity = (sender: string) => sender;

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
const reducedSnapshot = () => window.matchMedia(REDUCED_QUERY).matches;
const reducedServerSnapshot = () => false;

function Fan({ front, children }: { front: number; children: (n: number, style: React.CSSProperties) => ReactNode }) {
  return CARD_NUMBERS.map((n, i) => {
    const slot = SLOTS[(i - front + CARD_NUMBERS.length) % CARD_NUMBERS.length];
    return children(n, {
      zIndex: slot.z,
      transform: `scale(var(--s)) translateX(${slot.x}%) rotate(${slot.rotate}deg)`,
    });
  });
}

export function CardStack({ className = '' }: { className?: string }) {
  const { t } = useT();
  const reduced = useSyncExternalStore(subscribeReduced, reducedSnapshot, reducedServerSnapshot);
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [visible, setVisible] = useState(true);
  const [inView, setInView] = useState(true);
  const [box, setBox] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    if (!box) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);

  const running = !reduced && !paused && !engaged && visible && inView;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setFront((f) => (f + 1) % CARD_NUMBERS.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <div
      className={`flex flex-col items-center gap-2 ${className}`}
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={() => setEngaged(false)}
    >
      <div
        ref={setBox}
        data-card-stack
        data-theme="dark"
        className="relative h-[300px] w-full overflow-hidden [--s:0.55] lg:h-[460px] lg:[--s:0.78]"
      >
        <div aria-hidden="true" className="absolute inset-0">
          <CardScopeContext.Provider value={SCOPE}>
            <Fan front={front}>
              {(n, style) => {
                const Card = cardComponent(n);
                return (
                  <div
                    key={n}
                    style={{ ...style, width: CARD_W, height: POST_H, marginLeft: -CARD_W / 2, marginTop: -POST_H / 2 }}
                    className="pointer-events-none absolute left-1/2 top-1/2 transition-transform duration-700 will-change-transform motion-reduce:transition-none"
                  >
                    <Card stats={sampleStats} nameOf={identity} format="post" />
                  </div>
                );
              }}
            </Fan>
          </CardScopeContext.Provider>
        </div>
      </div>
      {reduced ? null : (
        <button
          type="button"
          data-stack-toggle
          onClick={() => setPaused((p) => !p)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-mut hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
        >
          {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
          {paused ? t('stack.play') : t('stack.pause')}
        </button>
      )}
    </div>
  );
}
