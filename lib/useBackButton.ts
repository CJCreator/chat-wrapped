import { useEffect, useRef } from 'react';

interface Screen { onBack: () => void }

/** Open screens, innermost last. Back goes to the last one. */
const screens: Screen[] = [];
/** One spare history entry sits on top while a screen is open, so Back uses it up instead of leaving the site. */
let spare = false;
let removing = false;

function sync() {
  if (removing) return;
  if (screens.length > 0 && !spare) {
    spare = true;
    window.history.pushState(null, '');
  } else if (screens.length === 0 && spare) {
    spare = false;
    removing = true;
    window.history.back();
  }
}

/** After React has settled, so a screen that closes and one that opens in the same step cancel out. */
const syncSoon = () => setTimeout(sync);

function onPopState() {
  if (removing) {
    removing = false;
  } else if (spare) {
    spare = false;
    screens.at(-1)?.onBack();
  }
  syncSoon();
}

/** While `active`, the browser's Back button calls `onBack` instead of leaving the site. Doing nothing in it stays put. */
export function useBackButton(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });

  useEffect(() => {
    if (!active) return;
    const screen: Screen = { onBack: () => latest.current() };
    screens.push(screen);
    window.addEventListener('popstate', onPopState);
    syncSoon();
    return () => {
      screens.splice(screens.indexOf(screen), 1);
      syncSoon();
    };
  }, [active]);
}
