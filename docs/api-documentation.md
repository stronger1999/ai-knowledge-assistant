# API notes

Use the paths below on port 8000 or prefix them with /api on port 3000. The backend also has [interactive docs](http://127.0.0.1:8000/docs).

Register or sign in with JSON fields email and password (8–128 characters). Send the returned token as `Authorization: Bearer TOKEN` on all other requests.

| Method | Path | Input or result |
| --- | --- | --- |
| POST | /auth/register | Creates an account and returns a token |
| POST | /auth/login | Returns a new token |
| POST | /auth/logout | Revokes the current token |
| GET | /documents | Account email, AI availability and owned PDFs |
| POST | /documents/upload | Multipart field file. Optional query parameter use_ai=true embeds the document |
| GET | /documents/{id}/pages/{page} | Page number starting at 1 and reconstructed text |
| DELETE | /documents/{id} | Removes the document and its chat |
| POST | /chat | JSON fields document_id, question and optional use_ai |
| GET | /chat/history?document_id=ID | Last 100 entries in chronological order |
| DELETE | /chat/history?document_id=ID | Clears all entries for this document |

Both AI options default to false. A chat response contains question, answer, generated and sources. Each source contains page and text. A local search with no match returns an empty sources list.

Invalid sessions return 401. Missing or inaccessible documents return 404 on page, delete and chat requests. History queries for inaccessible IDs return an empty list. A bad PDF returns 422. Oversize uploads return 413. Upstream AI errors return 502.
