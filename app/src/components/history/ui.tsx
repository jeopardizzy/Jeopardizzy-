import { useEffect, useRef, type ReactNode } from "react";
import type { Piece } from "../../lib/history/richText";

/** Pill button for filters and tabs; `locked` shows a lock and opens the Full Club sheet. */
export function Pill({
  on,
  onClick,
  children,
  locked = false,
  label,
  color,
}: {
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
  locked?: boolean;
  label?: string;
  color?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
        on ? "border-sage bg-sage-soft text-sage-deep" : "border-line bg-surface text-mute hover:text-ink"
      }`}
    >
      {color && <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
      {children}
      {locked && <span aria-hidden>🔒</span>}
    </button>
  );
}

/** Highlighted note text (see lib/history/richText). */
export function Rich({ pieces }: { pieces: Piece[] }) {
  return (
    <>
      {pieces.map((p, i) => {
        let node: ReactNode = p.text;
        if (p.match) node = <mark>{node}</mark>;
        if (p.hl) node = <span className={`kw-${p.hl}`}>{node}</span>;
        if (p.bold) node = <strong className="rich-bold">{node}</strong>;
        return <span key={i}>{node}</span>;
      })}
    </>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6 ${className}`}>{children}</div>;
}

/** Simple modal: Escape and the backdrop close it; focus moves to Close and back. */
export function Dialog({
  title,
  color,
  onClose,
  children,
  footer,
}: {
  title: string;
  color: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t-8 bg-surface p-6 shadow-pop sm:rounded-3xl" style={{ borderTopColor: color }}>
        <div className="mb-3 flex justify-end">
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="rounded-full px-3 py-1 text-2xl leading-none text-mute hover:text-ink">
            ×
          </button>
        </div>
        {children}
        {footer && <div className="mt-6 flex justify-between gap-3 border-t border-line pt-4">{footer}</div>}
      </div>
    </div>
  );
}

/** US History follows OpenStax U.S. History (CC BY 4.0), which requires this credit. */
export function OpenStaxCredit() {
  return (
    <p className="mt-6 text-xs leading-relaxed text-mute">
      US History is adapted from <em>U.S. History</em> by P. Scott Corbett, Volker Janssen, John M. Lund, Todd Pfannestiel,
      Sylvie Waskiewicz and Paul Vickery, published by OpenStax (Rice University) under the{" "}
      <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        Creative Commons Attribution 4.0 licence
      </a>
      . Free to read at{" "}
      <a className="underline" href="https://openstax.org/details/books/us-history" target="_blank" rel="noreferrer">
        openstax.org
      </a>
      . Changes: rewritten as study notes, with timeline, flashcards and quizzes added.
    </p>
  );
}

/** British History notes are compiled from openly available sources. */
export function UkSources() {
  return (
    <p className="mt-6 text-xs leading-relaxed text-mute">
      British History is compiled and rewritten as study notes from openly available sources. Prime ministers’ parties and dates follow the GOV.UK “Past Prime Ministers” list.
    </p>
  );
}

export const shortTitle = (t: string) => t.split(" (")[0];
