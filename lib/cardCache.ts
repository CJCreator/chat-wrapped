/** Rendered PNGs, kept apart from lib/export.ts so the landing page can clear them without loading html-to-image or jszip. */
export const CACHE_LIMIT = 12;

/** Oldest entry leaves first. Promises are stored so two callers for one key share one render. */
export const cardCache = new Map<string, Promise<Blob>>();

export function clearCardCache(): void {
  cardCache.clear();
}
