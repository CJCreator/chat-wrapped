import { describe, expect, it } from 'vitest';
import { en } from './i18n/en';
import { ERROR_COPY, type ChatFileErrorCode } from './errors';

const camel = (code: string) => code.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

describe('ERROR_COPY', () => {
  const codes = Object.keys(ERROR_COPY) as ChatFileErrorCode[];

  it.each(codes)('%s starts with its English title', (code) => {
    const title = en.errors[`${camel(code)}Title` as keyof typeof en.errors];
    expect(ERROR_COPY[code].startsWith(title)).toBe(true);
  });

  it.each(codes)('%s has a fix line', (code) => {
    expect(en.errors[`${camel(code)}Fix` as keyof typeof en.errors].length).toBeGreaterThan(0);
  });

  it('keeps the protected zip prefixes', () => {
    expect(ERROR_COPY['zip-no-txt'].startsWith("We couldn't find the chat inside this zip.")).toBe(true);
    expect(ERROR_COPY['zip-damaged'].startsWith("This zip file can't be opened.")).toBe(true);
  });
});
