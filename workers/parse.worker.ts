import { applyAnonymization } from '../lib/anonymize';
import { parseChatText } from '../lib/parse';
import { personalStats } from '../lib/personal';
import { readChatFile } from '../lib/readFile';
import { createSession } from '../lib/session';
import { computeStats } from '../lib/stats';
import type { WorkerIn, WorkerOut } from '../lib/types';

const session = createSession({
  readFile: readChatFile,
  parseText: parseChatText,
  computeStats,
  personal: personalStats,
  anonymize: applyAnonymization,
  post: (out: WorkerOut) => self.postMessage(out),
});

self.onmessage = (event: MessageEvent<WorkerIn>) => {
  void session.handle(event.data);
};
self.onmessageerror = () => session.fail('unknown');
