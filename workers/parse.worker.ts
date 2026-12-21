import { applyAnonymization } from '../lib/anonymize';
import { findGroupTitle, parseChat } from '../lib/parse';
import { computeStats } from '../lib/stats';
import type { AnonymizeMode, ChatMessage, ChatStatsView, DateRange, WorkerIn, WorkerOut } from '../lib/types';

let messages: ChatMessage[] = [];
let groupTitle = '';
let range: DateRange = 'latest-year';
let mode: AnonymizeMode = 'off';
let cancelled = false;

const post = (out: WorkerOut) => self.postMessage(out);

function publish() {
  const stats: ChatStatsView = { ...computeStats(messages, range), groupTitle };
  post({ type: 'done', messages: messages.length, stats: applyAnonymization(stats, mode) });
}

async function parseFile(file: File) {
  cancelled = false;
  post({ type: 'progress', pct: 0, count: 0 });
  const input = /\.txt$/i.test(file.name) ? await file.text() : await file.arrayBuffer();
  const parsed = await parseChat(input, (pct) => {
    if (!cancelled) post({ type: 'progress', pct, count: 0 });
  });
  if (cancelled) return;
  if (parsed.length === 0) throw new Error('This file does not look like a WhatsApp chat export.');
  messages = parsed;
  groupTitle = findGroupTitle(file.name, parsed);
  post({ type: 'progress', pct: 100, count: parsed.length });
  publish();
}

self.onmessage = async (event: MessageEvent<WorkerIn>) => {
  const msg = event.data;
  try {
    if (msg.type === 'cancel') {
      cancelled = true;
    } else if (msg.type === 'parse') {
      range = msg.range;
      mode = msg.anonymizeMode;
      await parseFile(msg.file);
    } else if (msg.type === 'range') {
      range = msg.range;
      publish();
    } else if (msg.type === 'anonymize') {
      mode = msg.mode;
      publish();
    }
  } catch (error) {
    if (cancelled) return;
    const known = error instanceof Error && /zip/i.test(error.message) ? error.message : null;
    post({ type: 'error', message: known ?? 'This file does not look like a WhatsApp chat export.' });
  }
};
