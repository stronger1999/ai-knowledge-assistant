# AI Knowledge Assistant (Folio)

I’m a computer science student at Kielce University of Technology. The idea behind this project is pretty simple. If I have a long PDF open and I only remember a few words from a lecture, can I find the part I need and see which page it came from?

I called the app Folio. You can upload a PDF, ask a question and open the page behind the answer. I wanted to be able to use it while studying without paying for every search, so it starts in local mode.

![Two questions about the sample PDF, with the second source expanded](docs/demo.png)

## A quick example

I included a small [PDF](sample.pdf) with two pages so you can try it without uploading anything personal. After creating an account, upload the file and ask **What is the refund deadline?**

You should get “The refund deadline is 30 days after delivery.” Open the source and click **Read page 2**. The next sentence says to keep the receipt. That little detail is why I like having the page next to the answer.

Try asking the same question using completely different words. This is where the local search sometimes struggles.

## How the search works

The first version counted words that the question and a passage had in common. A word that appeared on almost every page could count just as much as a really useful one. I switched to BM25, which gives less weight to common words. The app picks a passage and then looks for a sentence in it to show you.

I also wanted to understand how RAG works, so I added a second mode. If you enable OpenAI **before uploading**, the backend creates embeddings for the passages. When you ask a question with AI turned on, it combines the word search with a vector search in Qdrant. The model gets up to three passages to work with. You can still read them yourself if the answer looks strange.

One small problem I ran into was splitting a sentence between two passages. I kept an overlap of 150 characters. That helps with search, but I have to remove the overlap again when putting the page back together. There’s a test for that in [test_app.py](backend/test_app.py).

## Running it on Windows

I used Python 3.12 and Node.js 24. If you have both installed, extract the project and double-click **start-windows.cmd**. The first run downloads the dependencies and builds the frontend. Wait for both servers to start, then open [localhost](http://127.0.0.1:3000). Close both terminals when you’re done.

If you prefer running the commands yourself, open two PowerShell windows in the project folder.

In the first window start the FastAPI backend.

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

In the second window start the Next.js frontend.

```powershell
cd frontend
npm.cmd ci
npm.cmd run build
npm.cmd start -- -H 127.0.0.1
```

Once everything is installed, you only need the last command in each folder. Build the frontend again if you change the UI.

## If you use Docker

Run `docker compose up --build` from the project folder and open the same address. Use `docker compose down` to stop it.

The Docker setup uses PostgreSQL. The manual setup uses SQLite. They keep separate accounts and documents, so if you switch between them you’ll see a different library.

## Trying the AI part

You can skip this section if you only want local search.

Set the environment variable `OPENAI_API_KEY` for the backend before starting it. For Docker you can copy `.env.example` to `.env` and fill in the key there. Keep it out of Git. The default chat model is `gpt-4o-mini`.

Turn on **Use OpenAI** in the sidebar. Uploading with this option on sends extracted text to OpenAI. Asking a question with it on sends the question, selected passages and up to two recent AI exchanges. API calls can cost money. A PDF uploaded in local mode only has keyword search until you upload it again with AI enabled.

## What I tested

From the project folder, with the backend environment active, run the following commands.

```sh
python -m pip install pytest
python -m pytest -q
```

The tests cover things like opening another account’s PDF, deleting a chat, reading a page and searching in Arabic. The AI tests use sample responses so they work without a key. The [browser test](tests/browser.py) goes through the app at desktop and phone sizes.

## Things I still want to improve

- Scanned notes are a problem. The PDF needs selectable text for now.
- The reader shows extracted text. Tables and formulas can lose their layout.
- I’d like to compare search results on real lecture notes in Arabic, French and English. A short sample PDF only tells me so much.

More details are in the [architecture notes](docs/architecture.md) and [API notes](docs/api-documentation.md).

[MIT License](LICENSE)
