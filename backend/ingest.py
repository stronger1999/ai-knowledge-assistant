"""Read local files without storing originals. Page numbers refer to PDF pages or text sections."""

from io import BytesIO
from pathlib import Path
from threading import Lock
from zipfile import ZipFile
import os
import shutil
import subprocess
import re
from defusedxml.ElementTree import fromstring
from fastapi import HTTPException
from pypdf import PdfReader

MAX_TEXT = 240000
MAX_PAGES = 100
OCR_LIMIT = 10
render_lock = Lock()
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def executable():
    path = os.getenv("TESSERACT_CMD") or shutil.which("tesseract")
    if not path and os.name == "nt":
        path = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    return path if path and Path(path).is_file() else None


def recognize(raw, index):
    import pypdfium2 as pdfium

    command = executable()
    if not command:
        raise HTTPException(422, "Install Tesseract to read scanned pages.")
    with render_lock, pdfium.PdfDocument(raw) as pdf:
        page = pdf[index]
        width, height = page.get_size()
        scale = min(3, 2400 / max(width, height))
        bitmap = page.render(scale=scale, grayscale=True)
        stream = BytesIO()
        bitmap.to_pil().save(stream, format="PNG")
    try:
        job = subprocess.run(
            [command, "stdin", "stdout", "-l", os.getenv("OCR_LANG", "eng")],
            input=stream.getvalue(),
            capture_output=True,
            timeout=18,
            check=True,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        raise HTTPException(
            422, "OCR failed. Check Tesseract language packs and scan quality."
        ) from exc
    return job.stdout.decode("utf-8")


def clean(text):
    return "\n".join(
        " ".join(l.split()) for l in text.replace("\x00", "").splitlines() if l.strip()
    )


def docx(raw):
    with ZipFile(BytesIO(raw)) as archive:
        if len(archive.infolist()) > 1000:
            raise ValueError
        body = archive.getinfo("word/document.xml")
        if body.file_size > 6_000_000:
            raise ValueError
        root = fromstring(archive.read(body))
        return "\n".join(
            "".join(node.text or "" for node in para.iter(W + "t"))
            for para in root.iter(W + "p")
        )


def sections(text):
    text = clean(text)
    if len(text) > MAX_TEXT:
        raise ValueError
    while text:
        end = len(text)
        if end > 3000:
            end = text.rfind("\n", 1400, 3000)
            if end < 0:
                end = text.rfind(" ", 1400, 3000)
            if end < 0:
                end = 3000
        yield text[:end]
        text = text[end:].lstrip()


def parse(raw, name, ocr=False):
    extension = Path(name).suffix.lower()
    if extension not in {".pdf", ".txt", ".docx"}:
        raise HTTPException(422, "Choose PDF, DOCX or UTF-8 TXT.")
    try:
        pages = []
        scanned = 0
        total = 0
        if extension == ".pdf":
            if not raw.startswith(b"%PDF-"):
                raise ValueError
            reader = PdfReader(BytesIO(raw))
            if reader.is_encrypted or len(reader.pages) > MAX_PAGES:
                raise ValueError
            for index, page in enumerate(reader.pages):
                text = clean(page.extract_text() or "")
                if not text and ocr:
                    scanned += 1
                    if scanned > OCR_LIMIT:
                        raise HTTPException(
                            422,
                            "Split the PDF into groups of 10 scanned pages for OCR.",
                        )
                    text = clean(recognize(raw, index))
                total += len(text)
                if total > MAX_TEXT:
                    raise ValueError
                pages.append(text)
        else:
            text = docx(raw) if extension == ".docx" else raw.decode("utf-8-sig")
            pages = list(sections(text))
        if len(pages) > MAX_PAGES:
            raise ValueError
        chunks = []
        for number, text in enumerate(pages, 1):
            for i in range(0, len(text), 850):
                chunks.append(dict(page=number, text=text[i : i + 1000]))
                if len(chunks) > 300:
                    raise ValueError
                if i + 1000 >= len(text):
                    break
        if not chunks:
            raise HTTPException(422, "No readable text. For scanned PDFs enable OCR.")
        return len(pages), chunks, sum(not t for t in pages)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            422,
            "Check the file format and limits (unlocked, 100 pages, 240,000 characters, 300 passages).",
        ) from exc
