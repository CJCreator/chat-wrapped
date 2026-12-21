// Usage: node scripts/make-big-chat.mjs <outPath> [lineCount=100001]
// Writes an Android-format, day-first, 24h WhatsApp export with the given number of messages.
import { writeFileSync } from 'node:fs';

const [outPath, countArg] = process.argv.slice(2);
if (!outPath) {
  console.error('Usage: node scripts/make-big-chat.mjs <outPath> [lineCount=100001]');
  process.exit(1);
}
const count = Number(countArg ?? 100001);
if (!Number.isInteger(count) || count < 1) {
  console.error('lineCount must be a positive whole number');
  process.exit(1);
}

const senders = ['Asha', 'Ravi', 'Meera', 'Kabir'];
const texts = [
  'good morning',
  'haha that is so funny 😂',
  'lol ok',
  'are we meeting today',
  'yes sure 👍',
  'send the bill please',
  'traffic is terrible in this city',
  'see you at 7',
  'done ✅',
  'birthday party on sunday 🎉',
  'what time is the train',
  'photos uploaded',
  'call me later',
  'rofl 🤣',
  'dinner at the usual place 🍛',
  'bhai kal milte hain',
  'cricket match tonight 🏏',
  'please share the notes',
];

const START_MS = Date.UTC(2024, 0, 1, 0, 0);
const SPAN_MINUTES = 400 * 24 * 60;
const pad = (n) => String(n).padStart(2, '0');

const lines = new Array(count);
for (let i = 0; i < count; i++) {
  const t = new Date(START_MS + Math.floor((i * SPAN_MINUTES) / count) * 60000);
  const stamp = `${pad(t.getUTCDate())}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCFullYear() % 100)}, ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  const sender = senders[i % senders.length];
  const text = texts[(i * 7) % texts.length];
  lines[i] = `${stamp} - ${sender}: ${text}`;
}

writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
console.log(`Wrote ${count} messages to ${outPath}`);
