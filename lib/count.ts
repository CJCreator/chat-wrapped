/**
 * Adds one to an anonymous total (see api/count.mjs). The word is the whole message: no chat data, no ID, no cookie.
 * Nothing waits for it, and offline or on a host without the function it quietly does nothing.
 */
export function count(total: 'visit' | 'wrap'): void {
  if (process.env.NODE_ENV !== 'production') return;
  fetch('/api/count', { method: 'POST', body: total, credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true }).catch(() => {});
}
