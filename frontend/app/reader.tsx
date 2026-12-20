import { useEffect, useRef } from "react";
export type Page = { page: number; text: string; highlight?: string };
export function Reader({
  current,
  count,
  go,
  close,
  busy,
}: {
  current: Page;
  count: number;
  go: (n: number) => void;
  close: () => void;
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    text.current?.scrollTo(0, 0);
    text.current?.querySelector("mark")?.scrollIntoView({ block: "center" });
  }, [current]);
  const index = current.highlight
    ? current.text.indexOf(current.highlight)
    : -1;
  return (
    <dialog ref={dialog} onCancel={close} aria-label="Page reader">
      <header>
        <strong>
          Page {current.page} of {count}
        </strong>
        <button className="plain" onClick={close}>
          Close ×
        </button>
      </header>
      <div ref={text} dir="auto">
        {index < 0 ? (
          current.text || "No text on this page."
        ) : (
          <>
            {current.text.slice(0, index)}
            <mark>{current.highlight}</mark>
            {current.text.slice(index + current.highlight!.length)}
          </>
        )}
      </div>
      <footer>
        <button
          disabled={busy || current.page <= 1}
          onClick={() => go(current.page - 1)}
        >
          ← Previous
        </button>
        <small>Extracted text</small>
        <button
          disabled={busy || current.page >= count}
          onClick={() => go(current.page + 1)}
        >
          Next →
        </button>
      </footer>
    </dialog>
  );
}
