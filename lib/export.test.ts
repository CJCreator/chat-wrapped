import { beforeEach, describe, expect, it, vi } from 'vitest';

const toBlob = vi.hoisted(() => vi.fn(async () => new Blob(['png'])));

vi.mock('html-to-image', () => ({ toBlob, getFontEmbedCSS: async () => '' }));

import { clearCardCache, renderCard } from './export';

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
