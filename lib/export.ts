import { getFontEmbedCSS, toBlob } from 'html-to-image';
import JSZip from 'jszip';
import { CARD_W, POST_H, STORY_H } from './format';
import type { ShareResult } from '../types/chat';

const PIXEL_RATIO = 1080 / CARD_W; // 2.7 → 1080×1350 (post) or 1080×1920 (story)
const CACHE_LIMIT = 12;

export interface CardJob { el: HTMLElement; filename: string; cacheKey?: string }

/** Renders run one at a time, so "Download all", a single download and background warm-ups can never overlap. */
let tail: Promise<unknown> = Promise.resolve();
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = tail.then(job, job);
  tail = run.catch(() => undefined);
  return run;
};

/** Built once: embedding the fonts on every render would refetch them each time. */
let fontCss: Promise<string> | null = null;
const fontEmbedCss = (el: HTMLElement) => {
  fontCss ??= document.fonts.ready
    .then(() => getFontEmbedCSS(el))
    .catch((e) => { fontCss = null; throw e; });
  return fontCss;
};

/** Blobs, not fetch(dataUrl): the page's CSP blocks fetching data: URLs. */
async function renderNow(el: HTMLElement): Promise<Blob> {
  await document.fonts.ready;
  const cs = getComputedStyle(el);
  const blob = await toBlob(el, {
    pixelRatio: PIXEL_RATIO,
    width: CARD_W,
    height: el.dataset.format === 'story' ? STORY_H : POST_H,
    fontEmbedCSS: await fontEmbedCss(el),
    backgroundColor: cs.getPropertyValue('--c-card').trim() || cs.backgroundColor,
    // Full-bleed square PNG: no rounded corners, so no transparent corners.
    style: { borderRadius: '0px', borderWidth: '0px' },
  });
  if (!blob) throw new Error('Could not render the card');
  return blob;
}

/** Oldest entry leaves first. Promises are stored so two callers for one key share one render. */
const cache = new Map<string, Promise<Blob>>();

export function clearCardCache(): void {
  cache.clear();
}

/** Render a card to a PNG blob. With a cacheKey the result is kept and reused. */
export function renderCard(el: HTMLElement, cacheKey?: string): Promise<Blob> {
  if (cacheKey) {
    const hit = cache.get(cacheKey);
    if (hit) return hit;
  }
  const job = enqueue(() => renderNow(el));
  if (cacheKey) {
    cache.set(cacheKey, job);
    job.catch(() => { if (cache.get(cacheKey) === job) cache.delete(cacheKey); });
    while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  }
  return job;
}

/** Pre-render in idle time so Share and Download feel instant. Errors are ignored: the real click will retry. */
export function warmCard(el: HTMLElement, cacheKey: string): void {
  const run = () => {
    if (!cache.has(cacheKey) && el.isConnected) renderCard(el, cacheKey).catch(() => undefined);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run);
  else setTimeout(run, 300);
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const isAbort = (e: unknown) => e instanceof Error && e.name === 'AbortError';

/** Share files if the browser can; 'cancelled' when the person closes the sheet; null when we should download instead. */
async function tryShare(files: File[]): Promise<'shared' | 'cancelled' | null> {
  if (!navigator.canShare?.({ files })) return null;
  try {
    await navigator.share({ files, title: 'My WhatsApp Chat Wrapped' });
    return 'shared';
  } catch (e) {
    return isAbort(e) ? 'cancelled' : null;
  }
}

/** Render one card and save it as a PNG file. */
export async function download(el: HTMLElement, filename: string, cacheKey?: string): Promise<'downloaded'> {
  saveBlob(await renderCard(el, cacheKey), filename);
  return 'downloaded';
}

/** Web Share with files; falls back to download (needed for WhatsApp/Instagram in-app browsers). */
export async function shareOrDownload(el: HTMLElement, filename: string, cacheKey?: string): Promise<ShareResult> {
  const blob = await renderCard(el, cacheKey);
  const shared = await tryShare([new File([blob], filename, { type: 'image/png' })]);
  if (shared) return shared;
  saveBlob(blob, filename);
  return 'downloaded';
}

/** Render every card in the list. The list is taken once, so a changed screen cannot mix formats in one export. */
async function renderAll(cards: CardJob[]): Promise<{ name: string; blob: Blob }[]> {
  const format = cards[0]?.el.dataset.format;
  const out: { name: string; blob: Blob }[] = [];
  for (const { el, filename, cacheKey } of cards) {
    if (!el.isConnected || el.dataset.format !== format) throw new Error('cards-changed');
    out.push({ name: filename, blob: await renderCard(el, cacheKey) });
  }
  return out;
}

async function saveZip(files: { name: string; blob: Blob }[], zipName: string) {
  const zip = new JSZip();
  for (const { name, blob } of files) zip.file(name, blob);
  saveBlob(await zip.generateAsync({ type: 'blob' }), zipName);
}

export async function downloadAll(cards: CardJob[], zipName: string): Promise<'downloaded'> {
  await saveZip(await renderAll(cards), zipName);
  return 'downloaded';
}

/** Share all cards as images; falls back to one zip download when the browser cannot share that many files. */
export async function shareAll(cards: CardJob[], zipName: string): Promise<ShareResult> {
  const rendered = await renderAll(cards);
  const shared = await tryShare(rendered.map(({ name, blob }) => new File([blob], name, { type: 'image/png' })));
  if (shared) return shared;
  await saveZip(rendered, zipName);
  return 'downloaded';
}
