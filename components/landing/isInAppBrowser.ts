const IN_APP = /WhatsApp|FBAN|FBAV|Instagram/i;

export function isInAppBrowser(ua: string): boolean {
  return IN_APP.test(ua);
}
