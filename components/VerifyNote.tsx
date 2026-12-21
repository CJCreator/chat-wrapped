export function VerifyNote() {
  return (
    <div data-verify-note className="flex flex-col items-center gap-1 text-xs text-mut">
      <p>Verify it yourself: open DevTools → Network. Zero requests carry your chat.</p>
      <a
        href="https://github.com/CJCreator/chat-wrapped"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold text-green underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
      >
        Source code on GitHub
      </a>
    </div>
  );
}
