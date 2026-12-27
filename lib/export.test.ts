import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toBlob = vi.hoisted(() => vi.fn(async () => new Blob(['png'])));

vi.mock('html-to-image', () => ({ toBlob, getFontEmbedCSS: async () => '' }));

import { clearCardCache, renderCard, shareAll, type CardJob } from './export';

const card = { dataset: {} } as unknown as HTMLElement;

describe('card render cache', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '', backgroundColor: '#000' }));
    toBlob.mockClear();
    clearCardCache();
  });

  it('reuses a render for the same key', async () => {
    await renderCard(card, 'a');
    await renderCard(card, 'a');
    expect(toBlob).toHaveBeenCalledTimes(1);
  });

  it('forgets every render after clearCardCache', async () => {
    await renderCard(card, 'a');
    clearCardCache();
    await renderCard(card, 'a');
    expect(toBlob).toHaveBeenCalledTimes(2);
  });
});

describe('sharing every card', () => {
  const jobs = [1, 2].map((n) => ({ el: { dataset: {}, isConnected: true } as unknown as HTMLElement, filename: `${n}.png`, cacheKey: `${n}` })) satisfies CardJob[];
  const share = vi.fn<(data: ShareData) => Promise<void>>();
  const click = vi.fn();
  const phone = (userAgent: string) => vi.stubGlobal('navigator', { userAgent, canShare: () => true, share });
  const refuse = () => share.mockRejectedValueOnce(new DOMException('The tap is too old', 'NotAllowedError'));

  beforeEach(() => {
    vi.stubGlobal('document', { fonts: { ready: Promise.resolve() }, createElement: () => ({ click }) });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '', backgroundColor: '#000' }));
    vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
    phone('Android');
    share.mockReset().mockResolvedValue();
    click.mockReset();
    toBlob.mockClear();
    clearCardCache();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks for a second tap when the first is too old, then shares without rendering again', async () => {
    refuse();
    expect(await shareAll(jobs, 'all.zip')).toBe('ready');
    expect(click).not.toHaveBeenCalled();
    expect(await shareAll(jobs, 'all.zip', undefined, true)).toBe('shared');
    expect(share.mock.lastCall![0].files).toHaveLength(2);
    expect(toBlob).toHaveBeenCalledTimes(2);
  });

  it('downloads the zip when even a fresh tap is refused', async () => {
    refuse();
    expect(await shareAll(jobs, 'all.zip', undefined, true)).toBe('downloaded');
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('reports progress before each card', async () => {
    const seen: string[] = [];
    await shareAll(jobs, 'all.zip', (done, total) => seen.push(`${done}/${total}`));
    expect(seen).toEqual(['0/2', '1/2']);
  });

  it('sends the caption on Android only', async () => {
    await shareAll(jobs, 'all.zip');
    expect(share.mock.lastCall![0].text).toContain('https://');
    phone('iPhone');
    await shareAll(jobs, 'all.zip');
    expect(share.mock.lastCall![0]).not.toHaveProperty('text');
  });
});
