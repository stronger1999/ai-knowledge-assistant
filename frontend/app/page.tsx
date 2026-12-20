"use client";
import { useEffect, useRef, useState } from "react";
import { strings, type Locale } from "./i18n";
import { Reader, locator, type Page } from "./reader";
type Doc = { id: string; name: string; pages: number };
type Source = { text: string; page: number };
type Entry = {
  question: string;
  answer: string;
  generated: boolean;
  sources: Source[];
  mode?: string;
};
type Match = Source & { id: string; name: string };
type Account = {
  email: string;
  ai: boolean;
  ocr: boolean;
  ollama: string;
  documents: Doc[];
};
const logo = (
  <div className="brand" dir="ltr">
    <svg viewBox="0 0 42 42" width="38" aria-hidden="true">
      <rect width="42" height="42" rx="13" fill="#c4ed9a" />
      <path d="M9 10l11 4v20L9 29zm13 4 11-5v20l-11 5z" fill="#153e37" />
      <path d="M23 20l9-4" stroke="#c4ed9a" strokeWidth="2" />
    </svg>
    Sario
  </div>
);
function Books() {
  return (
    <svg aria-hidden="true" width="125" viewBox="0 0 138 110">
      <ellipse cx="70" cy="99" rx="64" ry="7" fill="#153e37" opacity=".1" />
      <g stroke="#183e37" strokeWidth="2" strokeLinejoin="round">
        <path fill="#f3a277" d="M23 56 10 85l60 16 53-19V55Z" />
        <path fill="#ffffec" d="M20 70v12l50 14 48-17V67" />
        <path fill="#73b399" d="M12 69 70 86l53-20-54-16Z" />
        <path
          fill="#fffbed"
          d="M24 24q28-2 45 14 18-21 50-20v46q-30-2-50 13-21-14-45-10Z"
        />
        <path
          d="M69 38v39M32 36l25 6M32 45l20 5M82 42l24-10M82 51l17-7"
          fill="none"
        />
        <path fill="#c4ed9a" d="M100 8l4 9 10 3-10 4-4 9-4-9-10-4 10-3Z" />
      </g>
    </svg>
  );
}
function saveNotes(doc: Doc, entries: Entry[]) {
  const file = {
    format: "sario-evidence-v1",
    document: doc.name,
    locator: doc.name.toLowerCase().endsWith(".pdf") ? "page" : "section",
    entries: entries.map((x) => ({
      ...x,
      mode: x.mode || (x.generated ? "openai" : "local"),
    })),
  };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }),
  );
  link.download = doc.name + ".evidence.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
export default function Home() {
  const [lang, setLang] = useState<Locale>("en"),
    [dark, setDark] = useState(false),
    [register, setRegister] = useState(false),
    [account, setAccount] = useState<Account>(),
    [doc, setDoc] = useState<Doc>(),
    [entries, setEntries] = useState<Entry[]>([]),
    [page, setPage] = useState<Page>(),
    [query, setQuery] = useState(""),
    [mode, setMode] = useState("local"),
    [ocr, setOCR] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState(""),
    [drag, setDrag] = useState(false),
    [across, setAcross] = useState(false),
    [matches, setMatches] = useState<Match[]>(),
    [drawer, setDrawer] = useState(false),
    [copied, setCopied] = useState(-1);
  const t = strings[lang],
    docs = account?.documents || [];
  const scroll = useRef<HTMLElement>(null),
    file = useRef<HTMLInputElement>(null);
  function clear() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("selected");
    setPage(undefined);
    setAccount(undefined);
    setDoc(undefined);
    setEntries([]);
    setMode("local");
    setOCR(false);
    setAcross(false);
    setMatches(undefined);
    setDrawer(false);
    setQuery("");
    setFilter("");
    setDrag(false);
    setRegister(false);
  }
  async function api(
    path: string,
    body?: object,
    method = body ? "POST" : "GET",
  ) {
    const headers = new Headers({
      Authorization: "Bearer " + sessionStorage.getItem("token"),
    });
    if (body && !(body instanceof FormData))
      headers.set("Content-Type", "application/json");
    const r = await fetch("/api/" + path, {
      method,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      cache: "no-store",
    });
    const result = await r.json().catch(() => null);
    if (!r.ok) {
      if (r.status === 401) clear();
      throw Error(typeof result?.detail === "string" ? result.detail : t.fail);
    }
    return result;
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.fail);
    } finally {
      setBusy(false);
    }
  }
  async function choose(next?: Doc) {
    const messages = next
      ? await api("chat/history?document_id=" + next.id)
      : [];
    setDoc(next);
    setEntries(messages);
    setPage(undefined);
    setQuery("");
    setAcross(false);
    setMatches(undefined);
    setDrawer(false);
    setCopied(-1);
    if (next) sessionStorage.setItem("selected", next.id);
    else sessionStorage.removeItem("selected");
  }
  async function load(id?: string) {
    const data: Account = await api("documents");
    setAccount(data);
    await choose(
      data.documents.find(
        (d) => d.id === (id || sessionStorage.getItem("selected")),
      ) || data.documents[0],
    );
  }
  useEffect(() => {
    const saved = localStorage.getItem("sario-lang");
    if (saved === "ar" || saved === "fr") setLang(saved);
    setDark(localStorage.getItem("sario-dark") === "yes");
    if (sessionStorage.getItem("token")) run(() => load());
  }, []);
  useEffect(() => {
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    localStorage.setItem("sario-lang", lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "night" : "day";
    localStorage.setItem("sario-dark", dark ? "yes" : "no");
  }, [dark]);
  useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = across ? 0 : el.scrollHeight;
  }, [entries, across]);
  function read(d: Doc, n: number, highlight?: string) {
    run(async () => {
      const result = await api("documents/" + d.id + "/pages/" + n);
      setPage({ ...d, ...result, highlight });
    });
  }
  async function ingest(files: File[]) {
    if (!files.length) return;
    if (files.length > 10) throw Error(t.limit);
    let latest,
      skipped = 0;
    setDrawer(false);
    setFilter("");
    try {
      for (const f of files) {
        if (f.size > 10485760) throw Error(f.name + " · " + t.size);
        const form = new FormData();
        form.append("file", f);
        const d = await api(
          "documents/upload?ocr=" + ocr + "&use_ai=" + (mode === "openai"),
          form,
        );
        latest = d.id;
        skipped += d.empty_pages || 0;
      }
    } finally {
      if (latest) await load(latest);
    }
    if (skipped) setError(t.skipped + " · " + skipped);
  }
  function example() {
    run(async () => {
      const name = lang === "en" ? "sample.pdf" : "sample-" + lang + ".txt";
      const r = await fetch("/" + name);
      if (!r.ok) throw Error(t.fail);
      await ingest([new File([await r.blob()], name)]);
    });
  }
  function send(q: string) {
    if (!q.trim()) return;
    run(async () => {
      if (across) {
        setMatches(await api("library/search", { question: q }));
        scroll.current?.scrollTo(0, 0);
      } else if (doc) {
        const entry = await api("chat", {
          question: q,
          document_id: doc.id,
          mode,
        });
        setEntries([...entries, entry].slice(-100));
        setQuery("");
      }
    });
  }
  const preferences = (
    <div className="prefs">
      <select
        aria-label="Language"
        value={lang}
        onChange={(e) => setLang(e.target.value as Locale)}
      >
        {(["en", "fr", "ar"] as Locale[]).map((l) => (
          <option key={l} value={l}>
            {strings[l].label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="ghost theme"
        aria-label={dark ? t.day : t.night}
        title={dark ? t.day : t.night}
        onClick={() => setDark(!dark)}
      >
        {dark ? "☀" : "☾"}
      </button>
    </div>
  );
  const notice = (
    <div className="notice" role="status">
      {busy ? t.working : error}
    </div>
  );
  if (!account)
    return (
      <main className="gate">
        <div className="panel">
          <div className="splash">
            {logo}
            <div>
              <Books />
              <h1>{t.intro}</h1>
              <p>{t.sub}</p>
            </div>
            <small dir="ltr">
              PDF &nbsp; / &nbsp; DOCX &nbsp; / &nbsp; TXT
            </small>
          </div>
          <div className="login">
            {preferences}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const body = Object.fromEntries(new FormData(e.currentTarget));
                run(async () => {
                  const { token } = await api(
                    register ? "auth/register" : "auth/login",
                    body,
                  );
                  sessionStorage.setItem("token", token);
                  await load();
                });
              }}
            >
              <h2>{register ? t.create : t.welcome}</h2>
              <label>
                {t.email}
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  dir="ltr"
                />
              </label>
              <label>
                {t.password}
                <input
                  type="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  name="password"
                  minLength={8}
                  maxLength={128}
                  placeholder={t.minimum}
                  required
                />
              </label>
              <button disabled={busy}>{register ? t.create : t.sign}</button>
              {notice}
              <button
                type="button"
                className="ghost"
                disabled={busy}
                onClick={() => {
                  setRegister(!register);
                  setError("");
                }}
              >
                {register ? t.sign : t.create}
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  const sample =
    doc?.name === "sample.pdf"
      ? "en"
      : doc?.name === "sample-ar.txt"
        ? "ar"
        : doc?.name === "sample-fr.txt"
          ? "fr"
          : undefined;
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const files = Array.from(e.dataTransfer.files);
        run(() => ingest(files));
      }}
    >
      {drag && <div className="drop">{t.drop}</div>}
      {page && (
        <Reader
          current={page}
          t={t}
          busy={busy}
          error={error}
          close={() => setPage(undefined)}
          go={(n) => read(page, n)}
        />
      )}
      {drawer && (
        <button
          className="veil"
          aria-label={t.close}
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={drawer ? "opened" : ""}>
        <div className="line">
          {logo}
          <button className="ghost mobile" onClick={() => setDrawer(false)}>
            ×
          </button>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept=".pdf,.txt,.docx"
          multiple
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            run(() => ingest(files));
          }}
        />
        <button
          className="new"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          ＋ {t.upload}
        </button>
        {account.ocr ? (
          <label className="check">
            <input
              type="checkbox"
              checked={ocr}
              onChange={(e) => setOCR(e.target.checked)}
            />
            {t.ocr}
          </label>
        ) : (
          <small>{t.noOCR}</small>
        )}
        <button
          disabled={busy}
          className={"global " + (across ? "chosen" : "")}
          onClick={() => {
            setAcross(true);
            setDrawer(false);
            setQuery("");
            setMatches(undefined);
            setError("");
          }}
        >
          ⌕ &nbsp;{t.entire}
        </button>
        <small className="cap">
          {t.library} · {docs.length}
        </small>
        {docs.length > 3 && (
          <input
            type="search"
            value={filter}
            placeholder={t.filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
        <nav>
          {docs.length === 0 && <small>{t.nothing}</small>}
          {docs
            .filter((d) => d.name.toLowerCase().includes(filter.toLowerCase()))
            .map((d) => (
              <button
                key={d.id}
                title={d.name}
                disabled={busy}
                className={!across && doc?.id === d.id ? "chosen" : ""}
                onClick={() => run(() => choose(d))}
              >
                <span className="ext">
                  {d.name.split(".").pop()?.toUpperCase()}
                </span>
                <bdi>{d.name}</bdi>
              </button>
            ))}
        </nav>
        <div className="sidefoot">
          <small>{account.email}</small>
          <button
            className="ghost"
            disabled={busy}
            onClick={() =>
              run(async () => {
                try {
                  await api("auth/logout", {});
                } finally {
                  clear();
                }
              })
            }
          >
            {t.out}
          </button>
        </div>
      </aside>
      <section>
        <header>
          <button
            className="mobile ghost"
            aria-label={t.toggle}
            onClick={() => setDrawer(true)}
          >
            ☰
          </button>
          <div className="name">
            <h3 dir="auto">{across ? t.entire : doc?.name || t.book}</h3>
            {!across && doc && (
              <small>
                {locator(doc.name, t)} · {doc.pages}
              </small>
            )}
          </div>
          {preferences}
        </header>
        <div className="bar">
          <select
            aria-label={t.settings}
            disabled={busy || across}
            value={across ? "local" : mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="local">{t.local}</option>
            {account.ollama && (
              <option value="ollama">Ollama · {account.ollama}</option>
            )}
            {account.ai && <option value="openai">OpenAI</option>}
          </select>
          {doc && !across && (
            <div className="tools">
              <button
                className="ghost"
                disabled={busy}
                onClick={() => read(doc, 1)}
              >
                {t.read}
              </button>
              {entries.length > 0 && (
                <>
                  <button
                    className="ghost"
                    title={t.history}
                    disabled={busy}
                    onClick={() => saveNotes(doc, entries)}
                  >
                    {t.export}
                  </button>
                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(t.reset))
                        run(async () => {
                          await api(
                            "chat/history?document_id=" + doc.id,
                            undefined,
                            "DELETE",
                          );
                          setEntries([]);
                        });
                    }}
                  >
                    {t.clear}
                  </button>
                </>
              )}
              <button
                className="ghost red"
                disabled={busy}
                onClick={() => {
                  if (confirm(t.remove))
                    run(async () => {
                      await api("documents/" + doc.id, undefined, "DELETE");
                      setDoc(undefined);
                      setEntries([]);
                      await load();
                    });
                }}
              >
                {t.del}
              </button>
            </div>
          )}
        </div>
        {mode !== "local" && (
          <div className="alert">{mode === "ollama" ? t.ollama : t.cloud}</div>
        )}
        <article ref={scroll}>
          <div className="column">
            {across ? (
              <>
                <h2>{t.all}</h2>
                <p>{t.across}</p>
                {matches?.length === 0 && <p>{t.no}</p>}
                {matches?.map((m) => {
                  const d = docs.find((x) => x.id === m.id)!;
                  return (
                    <div key={m.id} className="hit">
                      <h3 dir="auto">{m.name}</h3>
                      <p dir="auto">{m.text}</p>
                      <button
                        className="ghost"
                        disabled={busy}
                        onClick={() => read(d, m.page, m.text)}
                      >
                        {locator(m.name, t)} {m.page}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => run(() => choose(d))}
                      >
                        {t.open}
                      </button>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                {!entries.length && (
                  <div className="intro">
                    <Books />
                    <h2>{doc ? t.first : t.start}</h2>
                    <p>{doc ? t.tip : t.hint}</p>
                    {!doc ? (
                      <div className="cta">
                        <button
                          disabled={busy}
                          onClick={() => file.current?.click()}
                        >
                          {t.upload}
                        </button>
                        <button
                          className="ghost"
                          disabled={busy}
                          onClick={example}
                        >
                          {t.example}
                        </button>
                      </div>
                    ) : (
                      sample && (
                        <div className="suggest">
                          {[
                            strings[sample].sampleB,
                            strings[sample].sampleQ,
                          ].map((q) => (
                            <button
                              className="ghost"
                              dir="auto"
                              disabled={busy}
                              key={q}
                              onClick={() => send(q)}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      )
                    )}
                  </div>
                )}
                {entries.map((entry, i) => (
                  <div className="turn" key={i}>
                    <p dir="auto" className="question">
                      {entry.question}
                    </p>
                    <div className="line">
                      <small className="cap">
                        {entry.generated
                          ? t.answer +
                            " · " +
                            (entry.mode === "ollama" ? "Ollama" : "OpenAI")
                          : entry.sources.length
                            ? t.quote
                            : t.search}
                      </small>
                      <button
                        className="ghost copy"
                        onClick={() =>
                          run(async () => {
                            await navigator.clipboard.writeText(entry.answer);
                            setCopied(i);
                            setTimeout(() => setCopied(-1), 1700);
                          })
                        }
                      >
                        {copied === i ? t.copied : t.copy}
                      </button>
                    </div>
                    <p dir="auto" className="answer">
                      {entry.sources.length ? entry.answer : t.no}
                    </p>
                    {entry.sources.map((s, j) => (
                      <details key={j}>
                        <summary>
                          {t.source} {j + 1} &nbsp; · &nbsp;{" "}
                          {locator(doc?.name || "", t)} {s.page}
                        </summary>
                        <p dir="auto">{s.text}</p>
                        {doc && (
                          <button
                            className="ghost"
                            disabled={busy}
                            onClick={() => read(doc, s.page, s.text)}
                          >
                            {t.view} ↗
                          </button>
                        )}
                      </details>
                    ))}
                  </div>
                ))}
              </>
            )}
          </div>
        </article>
        {notice}
        <footer className="bottom">
          <form
            className="ask"
            onSubmit={(e) => {
              e.preventDefault();
              send(query);
            }}
          >
            <input
              aria-label={t.query}
              dir="auto"
              disabled={busy || (!across && !doc)}
              placeholder={
                across ? t.all : mode === "local" ? t.query : t.prompt
              }
              value={query}
              maxLength={across ? 500 : 1500}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button disabled={busy || (!across && !doc) || !query.trim()}>
              {mode === "local" || across ? t.search : t.ask} ↑
            </button>
          </form>
          <small>{across || mode === "local" ? t.private : t.cite}</small>
        </footer>
      </section>
    </div>
  );
}
