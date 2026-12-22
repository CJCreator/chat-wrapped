const CHAT_TYPES = new Set(['text/plain', 'application/zip', 'application/x-zip-compressed']);

/** True when the file looks like a WhatsApp export: a .txt or .zip by name, or a matching MIME type (some Android pickers drop the extension). */
export function isChatFile(file: { name: string; type: string }): boolean {
  return /\.(txt|zip)$/i.test(file.name) || CHAT_TYPES.has(file.type.toLowerCase());
}
