import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Loop = typeof import('./shareLoop');

async function fresh(): Promise<Loop> {
  vi.resetModules();
  return import('./shareLoop');
}

describe('whatsAppUrl', () => {
  it('encodes emoji, colon and slashes exactly like encodeURIComponent', async () => {
    const { whatsAppUrl } = await fresh();
    const caption = 'We got Wrapped 👀 Make yours (free): https://x.in';
    expect(whatsAppUrl(caption)).toBe(`https://wa.me/?text=${encodeURIComponent(caption)}`);
    expect(whatsAppUrl(caption)).toContain('%F0%9F%91%80');
    expect(whatsAppUrl(caption)).toContain('%3A');
    expect(whatsAppUrl(caption)).toContain('%2F');
  });
});

describe('buildCaption', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { location: { origin: 'https://example.test' } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('takes only a language, never chat data', async () => {
    const { buildCaption } = await fresh();
    expect(buildCaption.length).toBe(1);
  });

  it('is fixed text plus the site address', async () => {
    const { buildCaption } = await fresh();
    expect(buildCaption('en')).toBe('We got Wrapped 👀 Make yours (free, stays on your phone): https://example.test');
  });
});

describe('share loop rules', () => {
  it('ignores a cancel', async () => {
    const { getShareLoop } = await fresh();
    getShareLoop().notify('cancelled');
    expect(getShareLoop().toastOpen).toBe(false);
    expect(getShareLoop().inviteVisible).toBe(false);
  });

  it('opens on the first success only, then keeps the invite button', async () => {
    const { getShareLoop } = await fresh();
    getShareLoop().notify('downloaded');
    expect(getShareLoop().toastOpen).toBe(true);
    expect(getShareLoop().inviteVisible).toBe(true);
    getShareLoop().close();
    expect(getShareLoop().toastOpen).toBe(false);
    getShareLoop().notify('shared');
    expect(getShareLoop().toastOpen).toBe(false);
    expect(getShareLoop().inviteVisible).toBe(true);
    getShareLoop().open();
    expect(getShareLoop().toastOpen).toBe(true);
  });

  it('a cancel does not use up the one automatic open', async () => {
    const { getShareLoop } = await fresh();
    getShareLoop().notify('cancelled');
    getShareLoop().notify('shared');
    expect(getShareLoop().toastOpen).toBe(true);
  });
});
