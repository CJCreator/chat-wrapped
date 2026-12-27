import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../api/count.mjs';
import { count } from './count';

const send = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const post = (body: string) => POST(new Request('https://example.test/api/count', { method: 'POST', body, headers: { cookie: 'id=secret', 'x-forwarded-for': '203.0.113.9' } }));

beforeEach(() => {
  send.mockReset().mockImplementation(async () => new Response('[]'));
  vi.stubGlobal('fetch', send);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('POST /api/count', () => {
  beforeEach(() => {
    vi.stubEnv('KV_REST_API_URL', 'https://db.test');
    vi.stubEnv('KV_REST_API_TOKEN', 'token');
    vi.stubEnv('VERCEL_ENV', 'production');
  });

  it('adds one to the running total and to the day in India, and passes on nothing else', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-27T19:00:00Z'), toFake: ['Date'] });
    expect((await post('wrap')).status).toBe(204);
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.lastCall!;
    expect(url).toBe('https://db.test/pipeline');
    expect(init.headers).toEqual({ Authorization: 'Bearer token' });
    expect(JSON.parse(init.body as string)).toEqual([
      ['HINCRBY', 'chat-wrapped', 'wraps', 1],
      ['HINCRBY', 'chat-wrapped', '2026-12-28 wraps', 1],
    ]);
  });

  it('refuses anything but the two words', async () => {
    for (const body of ['', 'visits', 'wrap ', 'constructor', '{"name":"Asha"}']) expect((await post(body)).status, body).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it('counts nothing on previews or without a database', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(await (await post('visit')).text()).toBe('not counting');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('KV_REST_API_URL', undefined);
    expect(await (await post('visit')).text()).toBe('not counting');
    expect(send).not.toHaveBeenCalled();
  });

  it('fails loudly when the database refuses, so it shows in the Vercel logs', async () => {
    send.mockResolvedValue(new Response('', { status: 401 }));
    await expect(post('visit')).rejects.toThrow('401');
  });
});

describe('count', () => {
  it('sends one word with no cookie and no referrer, and swallows failures', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    send.mockRejectedValue(new TypeError('offline'));
    count('visit');
    expect(send).toHaveBeenCalledWith('/api/count', expect.objectContaining({ method: 'POST', body: 'visit', credentials: 'omit', referrerPolicy: 'no-referrer' }));
  });

  it('stays quiet outside production builds', () => {
    count('visit');
    expect(send).not.toHaveBeenCalled();
  });
});
