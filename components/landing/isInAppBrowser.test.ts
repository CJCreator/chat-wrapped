import { describe, expect, it } from 'vitest';
import { inAppBrowserName, isInAppBrowser, openInBrowserUrl } from './isInAppBrowser';

const UAS: [string, string][] = [
  ['WhatsApp', 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 WhatsApp/2.24.1'],
  ['Facebook', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) [FBAN/FBIOS;FBAV/450.0;FBBV/1]'],
  ['Facebook', 'Mozilla/5.0 (Linux; Android 13; wv) [FB_IAB/FB4A;FBAV/440.0]'],
  ['Instagram', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Instagram 300.0.0'],
  ['Twitter', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Twitter for iPhone'],
  ['LinkedIn', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 LinkedInApp/9.30'],
  ['Snapchat', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Snapchat/12.60'],
  ['TikTok', 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 musical_ly_29.0.0'],
  ['TikTok', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 BytedanceWebview/d8a21c6'],
  ['TikTok', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 TikTok 30.0.0'],
  ['Telegram', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Telegram-iOS'],
  ['Line', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Safari Line/13.1.0'],
  ['this app', 'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'],
];

describe('isInAppBrowser', () => {
  it.each(UAS)('detects %s', (name, ua) => {
    expect(isInAppBrowser(ua)).toBe(true);
    expect(inAppBrowserName(ua)).toBe(name);
  });

  it('ignores normal browsers and empty strings', () => {
    const plain = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
      '',
    ];
    for (const ua of plain) {
      expect(isInAppBrowser(ua)).toBe(false);
      expect(inAppBrowserName(ua)).toBeNull();
    }
  });
});

describe('openInBrowserUrl', () => {
  const href = 'https://chatwrapped.in/results?x=1';
  it('builds a Chrome intent on Android', () => {
    expect(openInBrowserUrl(href, 'Mozilla/5.0 (Linux; Android 13; wv)')).toEqual({
      label: 'Open in Chrome',
      url: 'intent://chatwrapped.in/results?x=1#Intent;scheme=https;package=com.android.chrome;end',
    });
  });
  it('builds a Safari link on iOS', () => {
    expect(openInBrowserUrl(href, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toEqual({
      label: 'Open in Safari',
      url: 'x-safari-https://chatwrapped.in/results?x=1',
    });
  });
  it('returns null on desktop or a bad address', () => {
    expect(openInBrowserUrl(href, 'Mozilla/5.0 (Windows NT 10.0)')).toBeNull();
    expect(openInBrowserUrl('not a url', 'Android')).toBeNull();
  });
});
