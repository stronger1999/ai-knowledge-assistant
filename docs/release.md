# Sario 3 verification

- Python 3.12 on Linux, 15 tests passed on SQLite and 15 on PostgreSQL. The scan test used a real English image-only PDF. AI provider responses were mocked.
- Chromium at 1366 and 390 CSS pixels, using both the exported interface and Next.js. The mobile check uses a simulated viewport.
- Before a commercial release, run the launcher on a clean Windows PC, test your actual Ollama model or paid provider, check OCR on representative scans and test Docker if offering that option. No production security review has been performed.
