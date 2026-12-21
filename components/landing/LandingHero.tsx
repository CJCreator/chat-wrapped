'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { Lock, Upload, X } from 'lucide-react';
import { isInAppBrowser } from './isInAppBrowser';

const subscribe = () => () => {};
const inAppNow = () => isInAppBrowser(navigator.userAgent);

export function LandingHero({
  onFile,
  onSample,
  onOpenGuide,
}: {
  onFile: (file: File) => void;
  onSample: () => void;
  onOpenGuide: () => void;
}) {
  const inApp = useSyncExternalStore(subscribe, inAppNow, () => false);
  const [bannerClosed, setBannerClosed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(txt|zip)$/i.test(file.name)) {
      setError('That file type is not supported. Please choose a .txt or .zip WhatsApp export.');
      return;
    }
    setError('');
    onFile(file);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex items-center justify-center gap-2 bg-green/10 px-4 py-2.5 text-center text-sm font-semibold text-green">
        <Lock size={14} aria-hidden="true" />
        Your chat never leaves this device
      </div>

      {inApp && !bannerClosed && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 bg-yellow/10 px-4 py-2.5 text-sm text-yellow"
        >
          <span>
            You are in an in-app browser. Downloads and sharing may not work here. Open this page in Chrome or Safari.
          </span>
          <button type="button" aria-label="Dismiss" onClick={() => setBannerClosed(true)}>
            <X size={16} />
          </button>
        </div>
      )}

      <nav className="mx-auto flex w-full max-w-[1200px] items-center px-5 py-5 md:px-10">
        <span className="font-display text-lg font-bold tracking-tight text-ink">Chat Wrapped</span>
      </nav>

      <main className="mx-auto flex w-full max-w-[860px] flex-1 flex-col items-center px-5 pb-12 pt-6 text-center md:pt-12">
        <span className="rounded-full bg-elev px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-mut">
          Free. No sign-up. 100% local.
        </span>
        <h1 className="mt-6 font-display text-[40px] font-bold leading-[1.02] tracking-[-0.03em] text-ink md:text-[80px]">
          Your group chat, <span className="text-green">Wrapped.</span>
        </h1>
        <p className="mt-5 max-w-[620px] text-[15px] text-mut md:text-[19px]">
          Drop your WhatsApp export and get six shareable cards: who talks most, who replies fastest, and the
          funniest moments of the year.
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            accept(e.dataTransfer.files[0]);
          }}
          className={`mt-10 flex w-full flex-col items-center gap-4 rounded-card border-2 border-dashed border-green p-6 md:p-10 ${
            dragging ? 'bg-elev' : 'bg-card'
          }`}
        >
          <Upload size={36} className="text-green" aria-hidden="true" />
          <div className="font-display text-xl font-bold text-ink md:text-2xl">Drop your chat export here</div>
          <div className="text-sm text-mut">Accepts .txt or .zip from WhatsApp, up to 100,000 messages</div>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.zip"
            className="hidden"
            data-testid="chat-file-input"
            onChange={(e) => {
              accept(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-[14px] bg-green px-7 py-3.5 font-semibold text-bg shadow-[0_0_32px_-4px] shadow-green/50"
            >
              Choose chat file
            </button>
            <button
              type="button"
              onClick={onSample}
              className="rounded-[14px] border border-purple bg-purple/15 px-7 py-3.5 font-semibold text-purple-300"
            >
              Try with sample group chat
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm font-medium text-yellow">
              {error}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="mt-6 text-sm font-semibold text-green underline underline-offset-4"
        >
          How to export your WhatsApp chat
        </button>

        <ul className="mt-8 flex flex-wrap justify-center gap-2 text-xs font-semibold text-mut">
          {['No uploads', 'No accounts', 'Works offline'].map((t) => (
            <li key={t} className="rounded-full bg-elev px-3 py-1.5">
              {t}
            </li>
          ))}
        </ul>
      </main>

      <footer className="px-5 py-6 text-center text-xs text-faint">
        Not affiliated with WhatsApp. Made for fun, runs in your browser.
      </footer>
    </div>
  );
}
