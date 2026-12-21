import { ChatFileError } from './errors';

export const MAX_TEXT_BYTES = 64 * 1024 * 1024;

const EOCD_SEARCH_BYTES = 65_557;
const MAX_CENTRAL_DIRECTORY_BYTES = 4 * 1024 * 1024;
const FALLBACK_MAX_ZIP_BYTES = 150 * 1024 * 1024;
const SNIFF_BYTES = 4096;

interface ZipEntry {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  size: number;
  headerOffset: number;
}

const readBytes = async (file: Blob, start: number, end: number) => new Uint8Array(await file.slice(start, end).arrayBuffer());

const isZipHeader = (b: Uint8Array) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/** Picks the chat file inside a zip: _chat.txt first, then "WhatsApp Chat…", then the first .txt. */
function pickEntry<T extends { name: string }>(entries: T[]): T {
  const candidates = entries.filter((e) => !e.name.endsWith('/') && /\.txt$/i.test(e.name) && !e.name.startsWith('__MACOSX/'));
  const base = (e: T) => e.name.slice(e.name.lastIndexOf('/') + 1).toLowerCase();
  const pick = candidates.find((e) => base(e) === '_chat.txt') ?? candidates.find((e) => base(e).startsWith('whatsapp chat')) ?? candidates[0];
  if (!pick) throw new ChatFileError('zip-no-txt');
  return pick;
}

/** Share of NUL bytes among the bytes at one position parity (0 = even, 1 = odd) in the first 4 KB. */
function nulShare(bytes: Uint8Array, parity: number): number {
  const end = Math.min(bytes.length, SNIFF_BYTES);
  let nul = 0;
  let total = 0;
  for (let i = parity; i < end; i += 2) {
    total++;
    if (bytes[i] === 0) nul++;
  }
  return total === 0 ? 0 : nul / total;
}

/** Decodes by BOM (UTF-8, UTF-16LE, UTF-16BE), then by NUL pattern, then falls back to UTF-8. */
function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  if (nulShare(bytes, 1) > 0.2) return new TextDecoder('utf-16le').decode(bytes);
  if (nulShare(bytes, 0) > 0.2) return new TextDecoder('utf-16be').decode(bytes);
  return new TextDecoder('utf-8').decode(bytes);
}

async function readCentralDirectory(file: File): Promise<ZipEntry[]> {
  const tailStart = Math.max(0, file.size - EOCD_SEARCH_BYTES);
  const tail = await readBytes(file, tailStart, file.size);
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ChatFileError('zip-damaged');

  const count = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new ChatFileError('too-big');
  if (cdSize > MAX_CENTRAL_DIRECTORY_BYTES || cdOffset + cdSize > file.size) throw new ChatFileError('zip-damaged');

  const cd = await readBytes(file, cdOffset, cdOffset + cdSize);
  const cdView = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
  const names = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];
  let pos = 0;
  for (let n = 0; n < count; n++) {
    if (pos + 46 > cd.length || cdView.getUint32(pos, true) !== 0x02014b50) throw new ChatFileError('zip-damaged');
    const nameLen = cdView.getUint16(pos + 28, true);
    const extraLen = cdView.getUint16(pos + 30, true);
    const commentLen = cdView.getUint16(pos + 32, true);
    if (pos + 46 + nameLen > cd.length) throw new ChatFileError('zip-damaged');
    entries.push({
      flags: cdView.getUint16(pos + 8, true),
      method: cdView.getUint16(pos + 10, true),
      compressedSize: cdView.getUint32(pos + 20, true),
      size: cdView.getUint32(pos + 24, true),
      headerOffset: cdView.getUint32(pos + 42, true),
      name: names.decode(cd.subarray(pos + 46, pos + 46 + nameLen)),
    });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** Inflates raw deflate data, giving up with too-big once the output passes MAX_TEXT_BYTES. */
async function inflateCapped(data: Blob): Promise<Uint8Array> {
  const reader = data.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_TEXT_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new ChatFileError('too-big');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

async function readZipEntry(file: File): Promise<Uint8Array> {
  const entry = pickEntry(await readCentralDirectory(file));
  if (entry.flags & 1) throw new ChatFileError('zip-damaged');
  if (entry.size === 0xffffffff || entry.compressedSize === 0xffffffff || entry.size > MAX_TEXT_BYTES) throw new ChatFileError('too-big');

  const local = await readBytes(file, entry.headerOffset, entry.headerOffset + 30);
  const localView = new DataView(local.buffer, local.byteOffset, local.byteLength);
  if (local.length < 30 || localView.getUint32(0, true) !== 0x04034b50) throw new ChatFileError('zip-damaged');
  const start = entry.headerOffset + 30 + localView.getUint16(26, true) + localView.getUint16(28, true);
  const data = file.slice(start, start + entry.compressedSize);

  if (entry.method === 0) return new Uint8Array(await data.arrayBuffer());
  if (entry.method === 8) return inflateCapped(data);
  throw new ChatFileError('zip-damaged');
}

/** Older browsers without DecompressionStream: load the whole zip, but only when it is small enough. */
async function readZipEntryWithJsZip(file: File): Promise<Uint8Array> {
  if (file.size > FALLBACK_MAX_ZIP_BYTES) throw new ChatFileError('too-big');
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entry = pickEntry(Object.values(zip.files));
  const bytes = await entry.async('uint8array');
  if (bytes.length > MAX_TEXT_BYTES) throw new ChatFileError('too-big');
  return bytes;
}

/** Reads a WhatsApp export (.txt, or the chat .txt inside a .zip). Throws ChatFileError only. */
export async function readChatFile(file: File): Promise<string> {
  const looksZipped = /\.zip$/i.test(file.name);
  let isZip = looksZipped;
  try {
    if (file.size === 0) throw new ChatFileError('empty');
    isZip = isZipHeader(await readBytes(file, 0, 4));
    if (!isZip && looksZipped) throw new ChatFileError('zip-damaged');

    if (!isZip) {
      if (file.size > MAX_TEXT_BYTES) throw new ChatFileError('too-big');
      return decodeText(new Uint8Array(await file.arrayBuffer()));
    }
    const bytes = typeof DecompressionStream === 'undefined' ? await readZipEntryWithJsZip(file) : await readZipEntry(file);
    return decodeText(bytes);
  } catch (error) {
    if (error instanceof ChatFileError) throw error;
    throw new ChatFileError(isZip ? 'zip-damaged' : 'read-failed');
  }
}
