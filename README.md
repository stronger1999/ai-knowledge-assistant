# Sario · AI Knowledge Assistant

I'm a final-year computer science student at Kielce University of Technology. I built Sario around a small problem I run into with long PDFs. I can usually remember what a paragraph was about, but I have no idea which page it was on.

The part I care about most is being able to check the answer. If I ask about a deadline, I want to see the sentence around it too. “30 days after delivery” and “30 days after purchase” are easy to mix up.

![Two questions about a sample shop policy and the paragraph used for the second answer](docs/demo.png)

## Try it on Windows

1. Extract the whole release ZIP to a writable folder. Install 64-bit Python 3.12 with the Python launcher.
2. Double-click `start-windows.cmd`. The first run downloads Python packages. The ZIP includes the built interface. A Git checkout also needs Node.js 24 to build it on the first run.
3. When the terminal says the server is running, open [Sario](http://127.0.0.1:8000). Create a local account. There is no email verification or password recovery.
4. Load the sample in English and ask **What is the refund deadline?** Expand the source and open page 2. Check what you need to keep for a return.
5. Press Ctrl+C in the terminal to stop. Use the same folder next time to keep your library.

If port 8000 is taken, open CMD in the extracted folder after setup and run `cd backend`, then `.venv\Scripts\python.exe -m uvicorn website:app --host 127.0.0.1 --port 8090`. Open the same address with port 8090.

## What I use it for

- Drop in PDFs, DOCX files or UTF-8 text. Search the whole library, then open a match to ask about that file.
- Switch between English, French and Arabic. The Arabic layout reads right to left. Use keywords in the language of the document. Changing the interface doesn't translate the file.
- Read the extracted text and check the highlighted passage. For Word and text files the numbers refer to sections, since page breaks depend on the layout.
- Export up to 100 recent turns for a document as JSON, including the passages. The export can contain private text. Check it before sharing.

[Arabic preview](docs/arabic.png) · [Phone preview](docs/mobile.png)

## How answers work

Local search is the default. It ranks passages by keywords and picks an excerpt. It runs without a model or API key. Short, specific search terms tend to work best.

To try the optional modes, copy `.env.example` to `.env` in the project root and restart Sario after editing it.

- **Ollama** — start Ollama and copy a model name from `ollama list` into `OLLAMA_MODEL`. Choose Ollama in the chat. The model receives matching text and recent context. Use a locally installed model and a local endpoint if you need to keep data on your computer.
- **OpenAI** — set `OPENAI_API_KEY` on the server. Cloud indexing sends the extracted chunks to OpenAI. Asking in cloud mode can send questions, relevant passages and recent conversation, even for files initially uploaded locally. Usage can cost money. Never commit your key.
- **Scans** — install Tesseract and the language packs you need. Set `TESSERACT_CMD` if it isn't detected. For example, use `OCR_LANG=ara+fra+eng` with all three installed. Restart and enable OCR before uploading. It only checks pages without extractable text, up to 10 per file.

## Running the source

Use Python 3.12 in a virtual environment and Node.js 24. From the project root, run these in the first terminal.

```sh
python -m pip install -r backend/requirements.txt
python -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

In a second terminal run the following and open [the development UI](http://127.0.0.1:3000).

```sh
cd frontend
npm ci
npm run dev -- --hostname 127.0.0.1
```

For PostgreSQL and the included OCR packs, try `docker compose up --build` and open port 3000. The Compose credentials are for local development. On Linux or macOS with the release ZIP, you can skip Node and run `python -m uvicorn website:app --app-dir backend --host 127.0.0.1` after installing the Python packages.

## Things to keep in mind

This is a local study tool. Keep it on your own machine and use trusted files. The database holds extracted text and conversation history without app-level encryption. SQLite creates `db.sqlite3` in the server's working directory, which is `backend` for the Windows launcher. Back it up with the server stopped. Deleting a document doesn't remove downloaded exports.

The file limits are 10 MiB, 100 pages or sections, 240,000 characters and 300 chunks. Complex tables can lose their layout, scans can misread numbers and generated answers can be wrong. Check the original before relying on an answer.

[Tests and setup](backend/README.md) · [API](docs/api-documentation.md) · [Design](docs/architecture.md) · [Ideas for later](docs/roadmap.md) · [MIT license](LICENSE)
