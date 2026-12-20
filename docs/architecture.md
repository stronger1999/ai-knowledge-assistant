# How Folio fits together

The Next.js frontend uses TypeScript and CSS. It forwards requests starting with /api to FastAPI on port 8000. Set API_URL at build time if your backend runs elsewhere. The Compose build uses the internal service name backend.

SQLAlchemy Core stores accounts, sessions, extracted passages and conversations in SQLite or PostgreSQL. Passwords use scrypt with a random salt. The browser keeps an opaque session token in session storage. The database holds its SHA-256 digest and a 24-hour expiry. Sign out to revoke the token. Older PostgreSQL installations with a 32-bit expiry column can upgrade it with `ALTER TABLE sessions ALTER COLUMN expires TYPE BIGINT` after backing up.

## From PDF to result

1. FastAPI checks the account and reads up to 10 MiB plus one byte from the uploaded file. pypdf extracts text from up to 100 pages. Encrypted files and documents without readable text are rejected.
2. Each page is divided into 1,000-character passages at 850-character intervals. The limit is 300 passages per document. Only extracted content, optional vectors and metadata are retained. The reader joins passages while skipping the overlap.
3. BM25 ranks passages inside the selected document. Local mode then ranks sentences in the top passage. Unicode normalization and a short stop-word list help with several languages.
4. If requested at upload time, text-embedding-3-small generates 512-dimensional vectors. SQL holds the durable copy. Embedded Qdrant builds a collection on first AI search and caches up to eight documents per process. No separate vector server is needed.
5. For indexed documents, the AI score combines 40% normalized BM25 and 60% non-negative cosine similarity. These weights are starting values. The previous AI question can help resolve a follow-up. At most three passages go into the answer prompt. Generated references can be wrong, so check the source buttons.
6. A user can export the last 100 visible entries as text, clear the whole conversation or delete a PDF and its conversation. Exported copies stay on the user's device.

This setup is intended for local use. Treat the database as sensitive. The default Compose credentials are for an isolated development machine. See the roadmap before exposing it to the internet.
