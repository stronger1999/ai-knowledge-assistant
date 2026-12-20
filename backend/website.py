"""One loopback-only process for the prebuilt Windows distribution."""

from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from main import app as api

app = FastAPI(openapi_url=None)
app.mount("/api", api)
app.mount(
    "/",
    StaticFiles(
        directory=Path(__file__).resolve().parents[1] / "frontend" / "out", html=True
    ),
)
