'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useBackButton } from '@/lib/useBackButton';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Gets focus on open. */
  focusRef: RefObject<HTMLElement | null>;
  className: string;
  children: ReactNode;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/** A native modal: the browser traps focus and makes the page behind inert. Esc, Back and a tap outside all close it. */
export function Dialog({ open, onClose, focusRef, className, children, ...name }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useBackButton(open, onClose);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const opener = document.activeElement;
    dialog.showModal();
    focusRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open, focusRef]);

  return (
    <dialog
      ref={ref}
      {...name}
      onClose={() => open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={className}
    >
      {children}
    </dialog>
  );
}
