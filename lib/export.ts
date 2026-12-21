import { toBlob, toPng } from 'html-to-image';
import JSZip from 'jszip';
import { CARD_W, POST_H, STORY_H } from './format';
import type { CardFormat } from './types';

const PIXEL_RATIO = 1080 / CARD_W; // 2.7 → 1080×1350 (post) or 1080×1920 (story)

/** Exports run one at a time, so "Download all" and a single download can never overlap. */
let tail: Promise<unknown> = Promise.resolve();
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = tail.then(job, job);
  tail = run.catch(() => undefined);
  return run;
};

/** Cards are designed at 400px wide. Action buttons live outside #card-n so they never export. */
const options = (el: HTMLElement) => ({
  pixelRatio: PIXEL_RATIO, width: CARD_W, height: el.dataset.format === 'story' ? STORY_H : POST_H,
});

/** Blobs, not fetch(dataUrl): the page's CSP blocks fetching data: URLs. */
const renderBlob = async (el: HTMLElement) => {
  const blob = await toBlob(el, options(el));
  if (!blob) throw new Error('Could not render the card');
  return blob;
};

export const cardToPng = (id: string) => {
  const el = document.getElementById(id)!;
  return enqueue(() => toPng(el, options(el)));
};

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Render one card and save it as a PNG file. */
export const download = (element: HTMLElement, filename: string) =>
  enqueue(async () => saveBlob(await renderBlob(element), filename));

/** Web Share with files; falls back to download (needed for WhatsApp/Instagram in-app browsers). */
export const shareOrDownload = (element: HTMLElement, filename: string): Promise<'shared' | 'downloaded'> =>
  enqueue(async () => {
    const blob = await renderBlob(element);
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'My WhatsApp Chat Wrapped' });
        return 'shared';
      } catch { /* cancelled or blocked → fall back to download */ }
    }
    saveBlob(blob, filename);
    return 'downloaded';
  });

export const downloadAll = (format: CardFormat) =>
  enqueue(async () => {
    const zip = new JSZip();
    for (let i = 1; i <= 6; i++) {
      zip.file(`wrapped-${i}-${format}.png`, await renderBlob(document.getElementById(`card-${i}`)!));
    }
    saveBlob(await zip.generateAsync({ type: 'blob' }), `chat-wrapped-${format}.zip`);
  });
