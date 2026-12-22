import { useSyncExternalStore } from 'react';
import type { ShareResult } from '@/types/chat';
import { translate } from './i18n';
import type { Lang } from './settings';
import { SITE_URL } from './site';

export function whatsAppUrl(caption: string): string {
  return `https://wa.me/?text=${encodeURIComponent(caption)}`;
}

export function siteUrl(): string {
  return SITE_URL || window.location.origin;
}

/** Fixed text plus the site address. It takes no chat data by design. */
export function buildCaption(lang: Lang): string {
  return translate(lang, 'share.caption', { url: siteUrl() });
}

export interface ShareLoopApi {
  toastOpen: boolean;
  inviteVisible: boolean;
  notify(outcome: ShareResult): void;
  open(): void;
  close(): void;
}

const listeners = new Set<() => void>();
let autoShown = false;
let toastOpen = false;
let inviteVisible = false;

const snapshot = (): ShareLoopApi => ({ toastOpen, inviteVisible, notify, open, close });
let current = snapshot();

function emit() {
  current = snapshot();
  listeners.forEach((listener) => listener());
}

function notify(outcome: ShareResult) {
  if (outcome === 'cancelled' || autoShown) return;
  autoShown = true;
  toastOpen = true;
  inviteVisible = true;
  emit();
}

function open() {
  if (toastOpen) return;
  toastOpen = true;
  emit();
}

function close() {
  if (!toastOpen) return;
  toastOpen = false;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getShareLoop = (): ShareLoopApi => current;

export function useShareLoop(): ShareLoopApi {
  return useSyncExternalStore(subscribe, getShareLoop, getShareLoop);
}
