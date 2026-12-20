# FastAPI backend

See [setup](../README.md) and [API notes](../docs/api-documentation.md).

Run tests from the project root using `python -m pytest -q`. The default tests use temporary SQLite files. Set TEST_DB to a dedicated postgresql+psycopg connection URL to run against PostgreSQL. Tests create and drop a unique schema per case.

For browser tests use a fresh development database. Start both servers, install Playwright with `python -m pip install playwright`, run `python -m playwright install chromium` and then `python tests/browser.py` from the root. The test creates throwaway accounts and deletes its sample documents.
