# Testing Sario

From the repository root in an activated Python 3.12 environment, install the packages and run the suite.

```sh
python -m pip install -r backend/requirements.txt pytest
python -m pytest -q
```

By default tests use temporary SQLite files. Set TEST_DB to a disposable postgresql+psycopg connection URL to exercise PostgreSQL with permission to create schemas. Cloud and Ollama responses are simulated. The scan test uses Tesseract if installed.

For browser tests use the two development servers from the main README with a disposable database. Install Playwright with `python -m pip install playwright`, run `python -m playwright install chromium`, then `python tests/browser.py`. Set SARIO_SITE to http://127.0.0.1:8000 for the combined release server. The tests register throwaway accounts and upload sample files.

The release UI is built in frontend with npm ci and npm run build with SARIO_EXPORT=1 set in the environment. Rebuild after changing the interface. Only the release ZIP includes frontend/out.
