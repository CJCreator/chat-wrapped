/** Kept free of React so the server layout can import it. lib/settings.ts re-exports both names. */
export const SETTINGS_KEY = 'chat-wrapped:settings';

/** Runs in <head> before first paint: marks the page as Hindi when the saved setting says so. */
export const LANG_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("${SETTINGS_KEY}")||"null");if(s&&s.lang==="hi"){var d=document.documentElement;d.lang="hi";d.setAttribute("data-lang","hi")}}catch(e){}})()`;
