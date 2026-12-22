export type ChatFileErrorCode = 'wrong-type' | 'not-chat' | 'empty' | 'too-big' | 'zip-no-txt' | 'zip-damaged' | 'read-failed' | 'unknown';

export class ChatFileError extends Error {
  constructor(readonly code: ChatFileErrorCode) {
    super(code);
    this.name = 'ChatFileError';
  }
}

/** The user only ever sees this text. Library error text (JSZip, DOMException) is never shown. */
export const ERROR_COPY: Record<ChatFileErrorCode, string> = {
  'wrong-type': "That's not a chat export. Pick the .txt or .zip file WhatsApp made.",
  'not-chat': "This file doesn't look like a WhatsApp chat export. In WhatsApp, open the chat, tap Export chat, and choose Without media.",
  'empty': 'This file is empty. Export the chat again and pick the new file.',
  'too-big': 'This chat is too big to open on this device. Export it again and choose Without media.',
  'zip-no-txt': "We couldn't find the chat inside this zip. Export the chat again and choose Without media.",
  'zip-damaged': "This zip file can't be opened. Export the chat again, or pick the .txt file instead.",
  'read-failed': "We couldn't read this file. Please try again.",
  'unknown': 'Something went wrong while reading this file. Please try again.',
};
