import type { ParsedChat, ParseReport } from './types';

/** One pass over the kept messages. Describes the whole file, not the date range, and holds no names. */
export function summarize(parsed: ParsedChat): ParseReport {
  const members = new Set<string>();
  let messages = 0;
  let media = 0;
  let systemLines = 0;
  for (const m of parsed.messages) {
    if (m.isSystemMessage) {
      systemLines++;
      continue;
    }
    messages++;
    members.add(m.sender);
    if (m.isMediaOmitted || m.mediaType) media++;
  }
  return {
    messages,
    members: members.size,
    media,
    systemLines,
    olderSkipped: parsed.totalFound - parsed.messages.length,
    dateOrder: parsed.dateOrder,
    dateOrderSource: parsed.dateOrderSource,
  };
}
