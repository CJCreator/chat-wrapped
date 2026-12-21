import { randomBytes } from 'node:crypto';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { ChatFileError, type ChatFileErrorCode } from './errors';
import { MAX_TEXT_BYTES, readChatFile } from './readFile';

const CHAT = '12/03/24, 10:15 - Asha: Hello नमस्ते 👩‍💻\n12/03/24, 10:16 - Ravi: Hi\n';

const asFile = (bytes: Uint8Array | string, name: string) => new File([bytes as BlobPart], name);

async function makeZip(files: Record<string, Uint8Array | string>, compression: 'STORE' | 'DEFLATE'): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [name, data] of Object.entries(files)) zip.file(name, data, { compression: name.endsWith('.jpg') ? 'STORE' : compression });
  return zip.generateAsync({ type: 'uint8array' });
}

/** Patches a field in the first central directory entry. */
function patchCentral(zipBytes: Uint8Array, offset: number, size: 2 | 4, value: number): Uint8Array {
  const out = zipBytes.slice();
  const view = new DataView(out.buffer);
  for (let i = out.length - 4; i >= 0; i--) {
    if (view.getUint32(i, true) === 0x02014b50) {
      if (size === 2) view.setUint16(i + offset, value, true);
      else view.setUint32(i + offset, value, true);
      return out;
    }
  }
  throw new Error('no central directory');
}

async function codeOf(promise: Promise<unknown>): Promise<ChatFileErrorCode | 'no-error'> {
  try {
    await promise;
    return 'no-error';
  } catch (error) {
    expect(error).toBeInstanceOf(ChatFileError);
    return (error as ChatFileError).code;
  }
}

function utf16(text: string, littleEndian: boolean, bom: boolean): Uint8Array {
  const units = (bom ? '﻿' : '') + text;
  const out = new Uint8Array(units.length * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < units.length; i++) view.setUint16(i * 2, units.charCodeAt(i), littleEndian);
  return out;
}

/** Wraps a file and counts how many bytes of it get read. */
function counted(file: File) {
  const state = { read: 0 };
  const slice = file.slice.bind(file);
  file.slice = (start?: number, end?: number, type?: string) => {
    state.read += Math.max(0, Math.min(end ?? file.size, file.size) - (start ?? 0));
    return slice(start, end, type);
  };
  for (const method of ['arrayBuffer', 'text', 'stream', 'bytes'] as const) {
    const original = (file as unknown as Record<string, () => unknown>)[method]?.bind(file);
    if (!original) continue;
    Object.defineProperty(file, method, {
      value: () => {
        state.read += file.size;
        return original();
      },
    });
  }
  return { file, state };
}

describe('readChatFile: text files', () => {
  it('reads a plain .txt', async () => {
    expect(await readChatFile(asFile(CHAT, 'chat.txt'))).toBe(CHAT);
  });

  it('reads UTF-8 with a BOM and drops the BOM', async () => {
    expect(await readChatFile(asFile('﻿' + CHAT, 'chat.txt'))).toBe(CHAT);
  });

  it('reads UTF-16LE with a BOM', async () => {
    expect(await readChatFile(asFile(utf16(CHAT, true, true), 'chat.txt'))).toBe(CHAT);
  });

  it('reads UTF-16BE with a BOM', async () => {
    expect(await readChatFile(asFile(utf16(CHAT, false, true), 'chat.txt'))).toBe(CHAT);
  });

  it('reads UTF-16LE without a BOM', async () => {
    expect(await readChatFile(asFile(utf16(CHAT, true, false), 'chat.txt'))).toBe(CHAT);
  });

  it('reads UTF-16BE without a BOM', async () => {
    expect(await readChatFile(asFile(utf16(CHAT, false, false), 'chat.txt'))).toBe(CHAT);
  });

  it('rejects an empty file', async () => {
    expect(await codeOf(readChatFile(asFile('', 'chat.txt')))).toBe('empty');
  });

  it('rejects a .txt over the size cap without reading it', async () => {
    const file = asFile(CHAT, 'chat.txt');
    Object.defineProperty(file, 'size', { value: MAX_TEXT_BYTES + 1 });
    expect(await codeOf(readChatFile(file))).toBe('too-big');
  });
});

describe('readChatFile: zip files', () => {
  it('reads a STORE zip', async () => {
    expect(await readChatFile(asFile(await makeZip({ '_chat.txt': CHAT }, 'STORE'), 'WhatsApp Chat with Asha.zip'))).toBe(CHAT);
  });

  it('reads a DEFLATE zip', async () => {
    expect(await readChatFile(asFile(await makeZip({ '_chat.txt': CHAT }, 'DEFLATE'), 'chat.zip'))).toBe(CHAT);
  });

  it('reads a zip whose name does not end in .zip', async () => {
    expect(await readChatFile(asFile(await makeZip({ '_chat.txt': CHAT }, 'DEFLATE'), 'chat.bin'))).toBe(CHAT);
  });

  it('prefers _chat.txt, then "WhatsApp Chat", then the first .txt, and skips __MACOSX', async () => {
    const zip = await makeZip(
      { '__MACOSX/_chat.txt': 'junk', 'a.txt': 'first', 'WhatsApp Chat with Asha.txt': 'named', 'sub/_chat.txt': 'chat' },
      'DEFLATE',
    );
    expect(await readChatFile(asFile(zip, 'x.zip'))).toBe('chat');
    expect(await readChatFile(asFile(await makeZip({ 'a.txt': 'first', 'WhatsApp Chat with Asha.txt': 'named' }, 'STORE'), 'x.zip'))).toBe('named');
    expect(await readChatFile(asFile(await makeZip({ 'b.TXT': 'first', 'c.txt': 'second' }, 'STORE'), 'x.zip'))).toBe('first');
  });

  it('reads only the chat entry from a zip holding a 20 MB photo', async () => {
    const zip = await makeZip({ '_chat.txt': CHAT, 'IMG-0001.jpg': new Uint8Array(randomBytes(20 * 1024 * 1024)) }, 'DEFLATE');
    const { file, state } = counted(asFile(zip, 'WhatsApp Chat with Asha.zip'));
    expect(file.size).toBeGreaterThan(20 * 1024 * 1024);
    expect(await readChatFile(file)).toBe(CHAT);
    expect(state.read).toBeLessThan(1024 * 1024);
  });

  it('gives too-big for a huge chat, whether it declares its size honestly or lies', async () => {
    const zip = await makeZip({ '_chat.txt': new Uint8Array(80 * 1024 * 1024) }, 'DEFLATE');
    expect(await codeOf(readChatFile(asFile(zip, 'bomb.zip')))).toBe('too-big');
    const lying = patchCentral(zip, 24, 4, 1000);
    expect(await codeOf(readChatFile(asFile(lying, 'bomb.zip')))).toBe('too-big');
  }, 60_000);

  it('gives zip-no-txt when there is no chat file', async () => {
    expect(await codeOf(readChatFile(asFile(await makeZip({ 'photo.jpg': 'x', 'notes.pdf': 'y' }, 'STORE'), 'a.zip')))).toBe('zip-no-txt');
  });

  it('gives zip-damaged for an encrypted entry', async () => {
    const zip = patchCentral(await makeZip({ '_chat.txt': CHAT }, 'STORE'), 8, 2, 1);
    expect(await codeOf(readChatFile(asFile(zip, 'a.zip')))).toBe('zip-damaged');
  });

  it('gives too-big for zip64 markers', async () => {
    const zip = await makeZip({ '_chat.txt': CHAT }, 'STORE');
    const out = zip.slice();
    const view = new DataView(out.buffer);
    for (let i = out.length - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50) view.setUint32(i + 16, 0xffffffff, true);
    }
    expect(await codeOf(readChatFile(asFile(out, 'a.zip')))).toBe('too-big');
  });

  it('gives zip-damaged for an unknown compression method', async () => {
    const zip = patchCentral(await makeZip({ '_chat.txt': CHAT }, 'STORE'), 10, 2, 12);
    expect(await codeOf(readChatFile(asFile(zip, 'a.zip')))).toBe('zip-damaged');
  });

  it('gives zip-damaged for a truncated zip', async () => {
    const zip = await makeZip({ '_chat.txt': CHAT }, 'DEFLATE');
    expect(await codeOf(readChatFile(asFile(zip.slice(0, zip.length - 30), 'a.zip')))).toBe('zip-damaged');
  });

  it('gives zip-damaged for non-zip bytes named .zip', async () => {
    expect(await codeOf(readChatFile(asFile(CHAT, 'chat.zip')))).toBe('zip-damaged');
  });

  it('gives empty for an empty file named .zip', async () => {
    expect(await codeOf(readChatFile(asFile('', 'chat.zip')))).toBe('empty');
  });
});
