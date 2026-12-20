# How a question gets answered

FastAPI checks the bearer session and looks up the document by both owner and ID. SQLite or PostgreSQL holds the text, optional vectors and history. Each passage is at most 1,000 characters, with up to 150 repeated at the start of the next passage. Splitting stops at page or section boundaries.

Local search compares terms and chooses an excerpt. Library search does this once per owned document, so its work grows with library size. Ollama uses the matching text to write an answer. OpenAI can also use similarity when the document was indexed with embeddings. Qdrant keeps up to eight recently used document collections in memory and rebuilds them from SQL as needed.

The Next.js server forwards /api to the backend. In the ZIP, website.py serves the exported interface and mounts the same API directly. Both paths use the same React source.

## Before hosting for others

Treat the bundled settings as single-machine defaults. A hosted service needs authentication review, HTTPS, rate and cost limits, isolation for file parsers, retention controls, backups and a privacy review. Keep exports and the database out of public folders.
