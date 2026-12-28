/** The only words this accepts, and the total each one adds to. */
const TOTALS = new Map([['visit', 'visits'], ['wrap', 'wraps']]);

/** The calendar day in India, e.g. "2026-12-27". */
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/**
 * Vercel function behind the anonymous counter. It adds one to a running total and to today's total.
 * It reads the one word in the body and nothing else: no IP address, cookie or header is looked at, stored or logged.
 *
 * Plain .mjs on purpose: Vercel compiles a .ts file here to ES module code but loads it as CommonJS, which crashes.
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function POST(request) {
  const total = TOTALS.get(await request.text());
  if (!total) return new Response(null, { status: 400 });

  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token, VERCEL_ENV: env } = process.env;
  // Preview builds must not add to the real numbers, and the site works without a database.
  if (!url || !token || env === 'preview') return new Response('not counting');

  const saved = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify([
      ['HINCRBY', 'chat-wrapped', total, 1],
      ['HINCRBY', 'chat-wrapped', `${today()} ${total}`, 1],
    ]),
    signal: AbortSignal.timeout(3000),
  });
  if (!saved.ok) throw new Error(`Counter database answered ${saved.status}`);
  return new Response(null, { status: 204 });
}
