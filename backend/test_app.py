from pathlib import Path
import os
from uuid import uuid4
import pytest
import sqlalchemy
from fastapi.testclient import TestClient

import main


@pytest.fixture
def client(tmp_path, monkeypatch):
    db = sqlalchemy.create_engine(
        os.environ.get("TEST_DB", f"sqlite:///{tmp_path}/test.db")
    )
    if db.dialect.name == "postgresql":
        schema = "test_" + uuid4().hex
        with db.begin() as conn:
            conn.execute(sqlalchemy.schema.CreateSchema(schema))
        db = db.execution_options(schema_translate_map={None: schema})
    monkeypatch.setattr(main, "db", db)
    monkeypatch.setattr(main, "key", None)
    main.schema.create_all(db)
    with TestClient(main.app) as session:
        yield session
    if db.dialect.name == "postgresql":
        with db.begin() as conn:
            conn.execute(sqlalchemy.schema.DropSchema(schema, cascade=True))
    db.dispose()


def signup(client, email="a@example.com"):
    r = client.post("/auth/register", json=dict(email=email, password="testpass123"))
    return {"Authorization": "Bearer " + r.json()["token"]}


def upload(client, h, use_ai=False):
    with open(Path(__file__).resolve().parents[1] / "sample.pdf", "rb") as f:
        r = client.post(
            "/documents/upload", params={"use_ai": use_ai}, headers=h, files={"file": f}
        )
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_access(client):
    assert client.get("/documents").status_code == 401
    h = signup(client)
    assert (
        client.post(
            "/documents/upload", headers=h, files={"file": ("bad.pdf", b"bad")}
        ).status_code
        == 422
    )
    client.post("/auth/logout", headers=h)
    assert client.get("/documents", headers=h).status_code == 401


def test_workflow(client):
    h = signup(client)
    other = signup(client, "b@example.com")
    id = upload(client, h)
    q = dict(document_id=id, question="What is the refund deadline?")
    path = "/chat/history?document_id=" + id
    assert client.get("/documents", headers=other).json()["documents"] == []
    assert client.post("/chat", headers=other, json=q).status_code == 404
    assert client.delete("/documents/" + id, headers=other).status_code == 404
    result = client.post("/chat", headers=h, json=q).json()
    assert result["sources"][0]["page"] == 2 and "30 days" in result["answer"]
    assert client.get(path, headers=other).json() == []
    assert client.get(path, headers=h).json() == [result]
    assert client.delete("/documents/" + id, headers=h).status_code == 200
    assert client.get(path, headers=h).json() == []


def test_ai(client, monkeypatch):
    monkeypatch.setattr(main, "key", "mock")

    def fake(path, **body):
        if path == "embeddings":
            return {
                "data": [
                    dict(
                        index=i,
                        embedding=[float("refund" in s.lower()), 0.1] + [0.0] * 510,
                    )
                    for i, s in enumerate(body["input"])
                ]
            }
        assert "30 days" in body["messages"][1]["content"]
        return {"choices": [{"message": {"content": "30 days [p. 2]"}}]}

    monkeypatch.setattr(main, "ai", fake)
    h = signup(client)
    id = upload(client, h, True)
    r = client.post(
        "/chat", headers=h, json=dict(document_id=id, question="Refund?", use_ai=True)
    ).json()
    assert r["generated"] and r["answer"] == "30 days [p. 2]"


def test_read_and_clear(client):
    h = signup(client)
    other = signup(client, "reader@example.com")
    doc = upload(client, h)
    path = f"/documents/{doc}/pages/"
    assert "receipt" in client.get(path + "2", headers=h).json()["text"]
    assert client.get(path + "2", headers=other).status_code == 404
    assert client.get(path + "3", headers=h).status_code == 404
    chat = "/chat/history?document_id=" + doc
    r = client.post(
        "/chat", headers=h, json=dict(document_id=doc, question="astronomy")
    ).json()
    assert not r["sources"]
    client.delete(chat, headers=other)
    assert len(client.get(chat, headers=h).json()) == 1
    client.delete(chat, headers=h)
    assert not client.get(chat, headers=h).json()
    assert client.get(path + "1", headers=h).status_code == 200


def test_local_stays_local(client, monkeypatch):
    monkeypatch.setattr(main, "key", "mock")
    monkeypatch.setattr(
        main, "ai", lambda *a, **kw: pytest.fail("Unexpected outbound call")
    )
    h = signup(client)
    doc = upload(client, h)
    r = client.post(
        "/chat", headers=h, json=dict(document_id=doc, question="refund")
    ).json()
    assert (
        not r["generated"]
        and r["answer"] == "The refund deadline is 30 days after delivery."
    )


def test_retrieval():
    from retrieval import retrieve

    chunks = [
        dict(page=1, text="المكتبة تفتح صباحا"),
        dict(page=2, text="شروط التَّسْجِيل في الجامعة"),
    ]
    assert retrieve("ما هي شروط تسجيل؟", chunks)[0]["page"] == 2
    assert retrieve("what is the", chunks) == []
    assert retrieve("délai", [dict(page=1, text="Quel est le DÉLAI ?")])[0]["page"] == 1


def test_login(client):
    h = signup(client)
    data = dict(email="A@example.com", password="testpass123")
    assert client.post("/auth/register", json=data).status_code == 409
    assert client.post("/auth/login", json=data).status_code == 200
    data["password"] = "wrongpassword"
    assert client.post("/auth/login", json=data).status_code == 401
    assert client.get("/documents", headers=h).status_code == 200


def test_bad_embeddings(client, monkeypatch):
    h = signup(client)
    monkeypatch.setattr(main, "key", "mock")
    monkeypatch.setattr(main, "ai", lambda *a, **kw: {"data": []})
    with open(Path(__file__).resolve().parents[1] / "sample.pdf", "rb") as f:
        assert (
            client.post(
                "/documents/upload?use_ai=true", headers=h, files={"file": f}
            ).status_code
            == 502
        )
    assert not client.get("/documents", headers=h).json()["documents"]


def test_no_key(client):
    h = signup(client)
    doc = upload(client, h)
    r = client.post(
        "/chat", headers=h, json=dict(document_id=doc, question="Refund?", use_ai=True)
    )
    assert r.status_code == 400
    assert client.get("/chat/history?document_id=" + doc, headers=h).json() == []


def test_overlap(client, monkeypatch):
    h = signup(client)
    text = ("A test paragraph. " * 170).strip()

    class Page:
        def extract_text(self):
            return text

    class PDF:
        is_encrypted = False
        pages = [Page()]

    monkeypatch.setattr(main.ingest, "PdfReader", lambda stream: PDF())
    doc = upload(client, h)
    result = client.get(f"/documents/{doc}/pages/1", headers=h)
    assert result.json()["text"] == text


def test_expired_session(client, monkeypatch):
    h = signup(client)
    from types import SimpleNamespace

    monkeypatch.setattr(main, "time", SimpleNamespace(time=lambda: 2**31))
    assert client.get("/documents", headers=h).status_code == 401


def test_library_is_private(client):
    owner = signup(client)
    other = signup(client, "other@example.com")
    res = client.post(
        "/documents/upload",
        headers=owner,
        files={"file": ("notes.txt", "تاريخ التسليم يوم الثلاثاء".encode())},
    )
    assert res.status_code == 200

    def find(h):
        return client.post(
            "/library/search", headers=h, json={"question": "التسليم"}
        ).json()

    assert find(owner)[0]["id"] == res.json()["id"]
    assert find(other) == []
    for file in [("bad.txt", b"\xff"), ("bad.docx", b"fake"), ("bad.exe", b"test")]:
        assert (
            client.post(
                "/documents/upload", headers=owner, files={"file": file}
            ).status_code
            == 422
        )


def test_word_table(client):
    from io import BytesIO
    from zipfile import ZipFile

    buf = BytesIO()
    with ZipFile(buf, "w") as f:
        f.writestr(
            "word/document.xml",
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Delivery is free.</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>',
        )
    h = signup(client)
    res = client.post(
        "/documents/upload", headers=h, files={"file": ("terms.docx", buf.getvalue())}
    )
    assert res.status_code == 200
    assert (
        "Delivery is free"
        in client.post("/library/search", headers=h, json={"question": "delivery"}).text
    )


@pytest.mark.skipif(not main.ingest.executable(), reason="Tesseract not installed")
def test_scanned_page(client):
    h = signup(client)
    raw = (Path(__file__).resolve().parents[1] / "tests/scan.pdf").read_bytes()
    for flag, code in [("false", 422), ("true", 200)]:
        res = client.post(
            "/documents/upload?ocr=" + flag,
            headers=h,
            files={"file": ("scan.pdf", raw)},
        )
        assert res.status_code == code, res.text


def test_ollama_chat(client, monkeypatch):
    h = signup(client)
    doc = upload(client, h)
    monkeypatch.setattr(main, "ollama_model", "example")

    def reply(url, **kwargs):
        assert url.endswith("/api/chat") and kwargs["json"]["model"] == "example"
        return main.httpx.Response(
            200,
            request=main.httpx.Request("POST", url),
            json={"message": {"content": "30 days after delivery."}},
        )

    monkeypatch.setattr(main.httpx, "post", reply)
    result = client.post(
        "/chat",
        headers=h,
        json=dict(document_id=doc, question="refund deadline", mode="ollama"),
    )
    assert result.json()["generated"] and result.json()["sources"]
