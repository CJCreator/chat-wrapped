import { describe, expect, it } from 'vitest';
import { isInAppBrowser } from './isInAppBrowser';

describe('isInAppBrowser', () => {
  it('detects WhatsApp, Facebook and Instagram browsers', () => {
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 13) WhatsApp/2.24.1')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/450.0]')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) Instagram 300.0')).toBe(true);
  });
  it('ignores normal browsers and empty strings', () => {
    expect(isInAppBrowser('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36')).toBe(false);
    expect(isInAppBrowser('')).toBe(false);
  });
});
