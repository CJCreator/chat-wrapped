// Heap guard for the parser (finding #10). Run it with a small heap to prove it:
//   $env:NODE_OPTIONS='--max-old-space-size=72'; npx vitest run lib/parse.memory.test.ts
// At 72 MB the old parser (three copies of the text plus a line array) died with "heap out of memory" every time,
// and this parser passes every time (it fails at 64). Without NODE_OPTIONS it is a plain 100,001-line check.
import { describe, expect, it } from 'vitest';
import { parseChatText } from './parse';

const SENDERS = ['Asha', 'Ravi'];
const LONG_TEXT = 'x'.repeat(140);
const pad = (n: number) => String(n).padStart(2, '0');

// Same shape as scripts/make-big-chat.mjs (Android, day-first, 24h), with long lines and an emoji so the text is two-byte.
// Written through a Buffer so building the input does not use the heap this test is measuring.
function buildChat(count: number): string {
  const buf = Buffer.alloc(count * (LONG_TEXT.length + 80));
  let offset = 0;
  const start = Date.UTC(2024, 0, 1);
  for (let i = 0; i < count; i++) {
    const t = new Date(start + Math.floor((i * 400 * 24 * 60) / count) * 60000);
    const stamp = `${pad(t.getUTCDate())}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCFullYear() % 100)}, ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
    offset += buf.write(`${stamp} - ${SENDERS[i % 2]}: ${LONG_TEXT} 😂 ${i}\n`, offset);
  }
  return buf.toString('utf8', 0, offset);
}

describe('parser memory', () => {
  it('parses 100,001 long lines and keeps the newest 100,000', () => {
    const { messages, totalFound } = parseChatText(buildChat(100_001), 'chat.txt');
    expect(totalFound).toBe(100_001);
    expect(messages).toHaveLength(100_000);
    expect(messages[0].id).toBe('0');
    expect(messages[99_999].content.endsWith('😂 100000')).toBe(true);
  });
});
