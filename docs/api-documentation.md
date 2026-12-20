# Sario API

Open /api/docs on the combined server or /docs on the direct FastAPI server for request schemas. Prefix these paths with /api when going through the UI server.

| Method and path | Use |
| --- | --- |
| GET /health | Check the process |
| POST /auth/register or /auth/login | Send JSON with email and password. Save the returned token |
| POST /auth/logout | End the current session |
| POST /documents/upload | Multipart field file. Optional query flags ocr=true and use_ai=true for OCR and cloud indexing |
| GET /documents | List files and available modes |
| GET /documents/{id}/pages/{page} | Read extracted text, numbered from 1 |
| POST /library/search | Send JSON with question, up to 500 characters |
| POST /chat | Send the payload below with a real document ID |
| GET /chat/history?document_id=ID | Last 100 entries |
| DELETE /chat/history?document_id=ID | Clear the thread |
| DELETE /documents/{id} | Remove the file and its chat |

Send Authorization with value Bearer followed by a space and your token for protected calls. Sessions expire after 24 hours.

```json
{"document_id":"ID","question":"What is the refund deadline?","mode":"local"}
```

Use local, ollama or openai. A 401 means you need to sign in again. A 413 means the file exceeds the upload limit. For 422 check the detail field.

The browser exports sario-evidence-v1 with document, locator and entries. Each entry contains question, answer, mode, generated and sources. A source has page and text. Interpret page using the file's locator. Exports are editable and contain only selected excerpts.
