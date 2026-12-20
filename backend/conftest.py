"""Never initialise a developer's real database during test collection."""

import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ.pop("OPENAI_API_KEY", None)
