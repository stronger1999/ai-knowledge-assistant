"use client";
import { useEffect, useState, useRef } from "react";
import { Reader, type Page } from "./reader";
type Doc = { id: string; name: string; pages: number };
type Entry = {
  question: string;
  answer: string;
  generated: boolean;
  sources: { page: number; text: string }[];
};
export default function Home() {
  const [user, setUser] = useState(""),
    [ai, setAi] = useState(false),
    [docs, setDocs] = useState<Doc[]>([]),
    [doc, setDoc] = useState<Doc>(),
    [entries, setEntries] = useState<Entry[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [register, setRegister] = useState(false),
    [q, setQuestion] = useState("");
  const [available, setAvailable] = useState(false);
  const [page, setPage] = useState<Page>();
  const [filter, setFilter] = useState("");
  const [drag, setDrag] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  function clear() {
    sessionStorage.removeItem("selected");
    sessionStorage.removeItem("token");
    setPage(undefined);
    setFilter("");
    setAi(false);
    setUser("");
    setDocs([]);
    setDoc(undefined);
    setEntries([]);
    setQuestion("");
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
    const res = await fetch("/api/" + path, {
      method,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) clear();
      throw Error(
        typeof data?.detail === "string"
          ? data.detail
          : "Request failed. Check your input and server.",
      );
    }
    return data;
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function choose(d?: Doc) {
    const rows = d ? await api("chat/history?document_id=" + d.id) : [];
    setPage(undefined);
    setDoc(d);
    if (d) sessionStorage.setItem("selected", d.id);
    setEntries(rows);
    setQuestion("");
  }
  async function load() {
    const data = await api("documents");
    setUser(data.email);
    setDocs(data.documents);
    setAvailable(data.ai);
    await choose(
      data.documents.find(
        (item: Doc) => item.id === sessionStorage.getItem("selected"),
      ) || data.documents[0],
    );
  }
  useEffect(() => {
    if (sessionStorage.getItem("token")) run(load);
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [entries]);

  function upload(file?: File) {
    if (!file || busy) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Maximum file size is 10 MB.");
      return;
    }
    run(async () => {
      const form = new FormData();
      form.append("file", file);
      const result = await api("documents/upload?use_ai=" + ai, form);
      setFilter("");
      setDocs([result, ...docs]);
      await choose(result);
    });
  }
  function read(n: number, highlight?: string) {
    if (!doc) return;
    run(async () => {
      const result = await api("documents/" + doc.id + "/pages/" + n);
      setPage({ ...result, highlight });
    });
  }
  function download() {
    const notes = entries
      .map((x) =>
        [
          x.question,
          x.answer,
          ...x.sources.map((s) => "Page " + s.page + " — " + s.text),
        ].join("\n\n"),
      )
      .join("\n\n────────\n\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([doc?.name || "", "\n\n", notes], {
        type: "text/plain;charset=utf-8",
      }),
    );
    link.download = (doc?.name || "Folio") + "-notes.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const logo = (
    <strong className="brand">
      <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
        <rect width="36" height="36" rx="11" fill="#184e43" />
        <path d="M9 10h8l10-4v19l-10 4-8-4Z" fill="#c1ebad" />
        <path d="M17 10v19l-8-4V10Z" fill="white" />
      </svg>{" "}
      Folio
    </strong>
  );
  const status = <div role="status">{busy ? "Working…" : error}</div>;
  if (!user)
    return (
      <main>
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              const result = await api(
                register ? "auth/register" : "auth/login",
                data,
              );
              sessionStorage.setItem("token", result.token);
              await load();
            });
          }}
        >
          {logo}
          <h1>{register ? "Create account" : "Welcome back"}</h1>
          <p>Search your PDFs and check the original passages.</p>
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              placeholder="8+ characters"
              minLength={8}
              required
            />
          </label>
          <button disabled={busy}>
            {register ? "Create account" : "Sign in"}
          </button>
          {status}
          <button
            className="plain"
            disabled={busy}
            type="button"
            onClick={() => {
              setRegister(!register);
              setError("");
            }}
          >
            {register ? "Back to sign in" : "Create an account"}
          </button>
        </form>
      </main>
    );
  return (
    <div
      className={drag ? "shell drag" : "shell"}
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
        upload(e.dataTransfer.files[0]);
      }}
    >
      {drag && <div className="drop">Drop your PDF here</div>}
      {page && doc && (
        <Reader
          current={page}
          count={doc.pages}
          go={read}
          busy={busy}
          close={() => setPage(undefined)}
        />
      )}
      <aside>
        {logo}
        <div className="mode">
          {available ? (
            <label>
              <input
                type="checkbox"
                checked={ai}
                disabled={busy}
                onChange={(e) => setAi(e.target.checked)}
              />{" "}
              Use OpenAI
            </label>
          ) : (
            <small>● Local search</small>
          )}
          {ai && (
            <p>
              New uploads send text to OpenAI. Questions send matching passages
              and recent AI turns.
            </p>
          )}
        </div>
        <label className="upload">
          ＋ Upload PDF
          <input
            aria-label="Upload PDF"
            type="file"
            accept=".pdf"
            disabled={busy}
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <small>MY DOCUMENTS · {docs.length}</small>
        {docs.length > 3 && (
          <input
            className="filter"
            placeholder="Filter files"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
        <nav>
          {docs
            .filter((d) => d.name.toLowerCase().includes(filter.toLowerCase()))
            .map((d) => (
              <button
                key={d.id}
                disabled={busy}
                className={d.id === doc?.id ? "active" : "plain"}
                onClick={() => run(() => choose(d))}
              >
                <span className="pdf">PDF</span> {d.name}
              </button>
            ))}
        </nav>
        <footer>
          {user}
          <button
            className="plain"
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
            Sign out
          </button>
        </footer>
      </aside>
      <section>
        <header>
          {doc ? (
            <>
              <span className="filename">
                {doc.name}{" "}
                <small>
                  · {doc.pages} {doc.pages === 1 ? "page" : "pages"}
                </small>
              </span>
              <div className="tools">
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => read(1)}
                >
                  Read
                </button>
                {!!entries.length && (
                  <>
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={download}
                    >
                      Export
                    </button>
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Clear this conversation? Your document will stay in the library.",
                          )
                        )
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
                      Clear chat
                    </button>
                  </>
                )}
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Delete this PDF and its conversation?"))
                      run(async () => {
                        await api("documents/" + doc.id, undefined, "DELETE");
                        setDoc(undefined);
                        setEntries([]);
                        await load();
                      });
                  }}
                >
                  Delete
                </button>
              </div>
            </>
          ) : (
            "Document workspace"
          )}
        </header>
        <article>
          {!entries.length && (
            <div className="intro">
              <svg
                width="106"
                height="92"
                viewBox="0 0 106 92"
                aria-hidden="true"
              >
                <rect
                  x="14"
                  y="12"
                  width="55"
                  height="70"
                  rx="7"
                  fill="#c5e1bd"
                  transform="rotate(-12 42 46)"
                />
                <rect
                  x="33"
                  y="8"
                  width="55"
                  height="70"
                  rx="7"
                  stroke="#25584b"
                  strokeWidth="2"
                  fill="#fff"
                />
                <path
                  stroke="#609483"
                  strokeWidth="3"
                  d="M45 24h30M45 34h25M45 44h19"
                />
                <circle
                  cx="76"
                  cy="58"
                  r="14"
                  stroke="#25584b"
                  strokeWidth="4"
                  fill="#e2f4d0"
                />
                <path
                  d="m86 68 13 13"
                  stroke="#25584b"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
              <h1>
                {doc ? "What would you like to find?" : "Start with a PDF"}
              </h1>
              <p>
                {doc
                  ? ai
                    ? "Ask a question to get an answer with page references."
                    : "Enter words from the document to find matching passages."
                  : "Drop a text-based PDF here or use Upload PDF. Up to 10 MB and 100 pages."}
              </p>
              {!doc && (
                <a href="/sample.pdf" download>
                  Download the sample PDF ↓
                </a>
              )}
              {doc?.name === "sample.pdf" && (
                <button
                  className="plain"
                  onClick={() => setQuestion("What is the refund deadline?")}
                >
                  Try “What is the refund deadline?”
                </button>
              )}
            </div>
          )}
          {entries.map((x, i) => (
            <div key={i}>
              <p dir="auto" className="question">
                {x.question}
              </p>
              <small>
                {x.generated
                  ? "AI ANSWER"
                  : x.sources.length
                    ? "FROM THE DOCUMENT"
                    : "SEARCH"}
              </small>
              <p dir="auto">{x.answer}</p>
              {x.sources.map((s, j) => (
                <details key={j}>
                  <summary>
                    Source {j + 1} · Page {s.page}
                  </summary>
                  <p dir="auto">{s.text}</p>
                  <button
                    disabled={busy}
                    className="plain"
                    onClick={() => read(s.page, s.text)}
                  >
                    Read page {s.page} →
                  </button>
                </details>
              ))}
            </div>
          ))}
          <div ref={end} />
        </article>
        {status}
        <form
          className="ask"
          onSubmit={(e) => {
            e.preventDefault();
            if (doc && q.trim())
              run(async () => {
                const x = await api("chat", {
                  document_id: doc.id,
                  question: q,
                  use_ai: ai,
                });
                setEntries([...entries, x].slice(-100));
                setQuestion("");
              });
          }}
        >
          <input
            aria-label="Question"
            dir="auto"
            disabled={!doc || busy}
            value={q}
            maxLength={1500}
            placeholder={ai ? "Ask about this PDF…" : "Search this PDF…"}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button disabled={busy || !doc || !q.trim()}>
            {ai ? "Ask" : "Search"} ↑
          </button>
        </form>
      </section>
    </div>
  );
}
