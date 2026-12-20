import { useEffect, useRef } from "react";
import { strings } from "./i18n";
export type Page = {
  page: number;
  text: string;
  highlight?: string;
  name: string;
  pages: number;
  id: string;
};
export function locator(name: string, t: typeof strings.en) {
  return name.toLowerCase().endsWith(".pdf") ? t.page : t.section;
}
export function Reader({
  current,
  go,
  close,
  busy,
  t,
  error,
}: {
  current: Page;
  go: (n: number) => void;
  close: () => void;
  busy: boolean;
  t: typeof strings.en;
  error: string;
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
    <dialog ref={dialog} onCancel={close} aria-label={t.reader}>
      <header>
        <div>
          <small>{t.notext}</small>
          <h3 dir="auto">{current.name}</h3>
        </div>
        <button className="ghost" onClick={close}>
          {t.close} ×
        </button>
      </header>
      <div className="paper" ref={text} dir="auto">
        {index < 0 ? (
          current.text || t.empty
        ) : (
          <>
            {current.text.slice(0, index)}
            <mark>{current.highlight}</mark>
            {current.text.slice(index + current.highlight!.length)}
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <footer>
        <button
          disabled={busy || current.page <= 1}
          onClick={() => go(current.page - 1)}
        >
          {t.prev}
        </button>
        <strong>
          {locator(current.name, t)} {current.page} / {current.pages}
        </strong>
        <button
          disabled={busy || current.page >= current.pages}
          onClick={() => go(current.page + 1)}
        >
          {t.next}
        </button>
      </footer>
    </dialog>
  );
}
