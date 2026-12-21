/** Public site address, e.g. https://chatwrapped.in. Empty when NEXT_PUBLIC_SITE_URL is unset. */
export const SITE_URL: string = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');

/** Host only, for the card stamp, e.g. "chatwrapped.in". Empty when unset or invalid. */
export const SITE_HOST: string = (() => {
  try {
    return SITE_URL ? new URL(SITE_URL).host.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
})();
