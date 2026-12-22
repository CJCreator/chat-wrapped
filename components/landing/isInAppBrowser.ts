/** Name given to an unrecognised in-app browser; the page swaps it for translated wording. */
export const THIS_APP = 'this app';

const APPS: { name: string; test: RegExp }[] = [
  { name: 'Instagram', test: /Instagram/i },
  { name: 'Facebook', test: /FBAN|FBAV|FB_IAB|FBIOS/i },
  { name: 'WhatsApp', test: /WhatsApp/i },
  { name: 'Twitter', test: /Twitter/i },
  { name: 'LinkedIn', test: /LinkedInApp/i },
  { name: 'Snapchat', test: /Snapchat/i },
  { name: 'TikTok', test: /musical_ly|BytedanceWebview|TikTok/i },
  { name: 'Telegram', test: /Telegram/i },
  { name: 'Line', test: / Line\//i },
  { name: THIS_APP, test: /; wv\)/i },
];

export function inAppBrowserName(ua: string): string | null {
  return APPS.find((a) => a.test.test(ua))?.name ?? null;
}

export function isInAppBrowser(ua: string): boolean {
  return inAppBrowserName(ua) !== null;
}

export function openInBrowserUrl(
  href: string,
  ua: string,
): { label: 'Open in Chrome' | 'Open in Safari'; url: string } | null {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  const rest = `${u.host}${u.pathname}${u.search}`;
  if (/Android/i.test(ua)) {
    return {
      label: 'Open in Chrome',
      url: `intent://${rest}#Intent;scheme=https;package=com.android.chrome;end`,
    };
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return { label: 'Open in Safari', url: `x-safari-https://${rest}` };
  }
  return null;
}
