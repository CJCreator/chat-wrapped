import { describe, expect, it } from 'vitest';
import { isChatFile } from './acceptFile';

describe('isChatFile', () => {
  it('accepts .TXT and .zip names', () => {
    expect(isChatFile({ name: 'Chat.TXT', type: '' })).toBe(true);
    expect(isChatFile({ name: 'WhatsApp Chat with X.zip', type: 'application/zip' })).toBe(true);
  });
  it('accepts a missing extension when the type is right', () => {
    expect(isChatFile({ name: 'chat', type: 'text/plain' })).toBe(true);
    expect(isChatFile({ name: 'chat', type: 'application/x-zip-compressed' })).toBe(true);
  });
  it('accepts an empty type when the name ends .txt', () => {
    expect(isChatFile({ name: 'chat.txt', type: '' })).toBe(true);
  });
  it('rejects images and unknown files', () => {
    expect(isChatFile({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(false);
    expect(isChatFile({ name: 'notes', type: '' })).toBe(false);
  });
});
