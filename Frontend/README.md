# Brain-wrought Frontend

Brain-wrought is the display name for this React + Vite + Tailwind CSS frontend for the Spring Boot backend. The UI includes document upload, a local recent-document library, streamed chat with cancellation and query fallback, locally persisted chat history, Markdown/citation rendering, semantic search, and a document detail dialog.

Brain-wrought: display and internal identifiers use the `brainwrought` namespace. API paths remain `/api/v1/...`.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```powershell
cd Frontend
npm install
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). Start the backend separately on `http://localhost:8081`.

The default API base is `/api/v1`. `Frontend/vite.config.js` proxies `/api` requests to `http://localhost:8081`, so local development uses the Vite origin and does not require browser CORS configuration. To point at a different backend, set `VITE_API_BASE_URL` (for example `http://localhost:8081/api/v1`) in a `Frontend/.env.local` file. For a production deployment, configure the backend to allow the frontend origin or put both behind a same-origin reverse proxy.

Create a production bundle with:

```powershell
npm run build
```

## Backend API contract and limitations

The frontend is wired to the controllers and DTOs currently in `src/`:

| Capability | Current backend behavior | Frontend behavior |
| --- | --- | --- |
| Upload | `POST /api/v1/documents/upload`, multipart field `file`; returns `ApiResponse<DocumentResponseDto>`. `POST /api/v1/documents/upload-multiple` also exists and accepts multipart field `files`. | Implemented through the single-file route; multiple selected files are sent sequentially so each file gets its own progress and error state. |
| List documents | `GET /api/v1/documents` returns `ApiResponse<List<DocumentMetadataDto>>`. | Loaded on startup and merged with browser-local metadata. The header reports API availability based on the list request or a successful upload/chat request. |
| Chat | `POST /api/v1/chat/query` accepts `question`, `documentId`, `topK`, `minSimilarity`, and `conversationId`; returns an answer with citations. | Used as the fallback when streaming is unavailable or fails. The adapter maps the UI's `query` to backend `question`. |
| Streaming chat | `POST /api/v1/chat/stream` accepts the same `ChatRequestDto` and returns `Flux<String>` as `text/event-stream`. | Streamed tokens render as received; Stop aborts the request. The current backend stream emits text only, so citations and conversation metadata are unavailable unless a final SSE event provides structured metadata. If the route is unavailable, has the wrong content type, returns no answer, or fails mid-stream, partial text is discarded and the UI falls back to `/chat/query`; this may submit the question again if the stream already began. |
| Semantic search | `POST /api/v1/chat/search/similarity` accepts `query`, `documentId`, `topK`, and `similaritySearch`; returns `query`, `totalMatches`, and `matches` containing citation/snippet data. | Connected to the search dialog and document filter. |
| Document details/chunks | `GET /api/v1/documents/{id}` returns metadata including page and chunk counts. There is no route to fetch the full chunk list/content. | Details refresh from the backend metadata route and show size, count, pages, upload date, and status. Chunk previews render only if included in the detail payload; otherwise the UI states that the backend does not expose them. |
| Delete | `DELETE /api/v1/documents/{id}` deletes metadata and attempts to purge vector rows. | Connected; local metadata is removed only after the backend confirms success. |

There is no CORS configuration found in the backend source, which is why the Vite proxy is used for local development. `DocumentParserService` currently routes non-PDF files through `PagePdfDocumentReader`; verify/fix backend parsing before relying on DOCX/TXT/MD uploads. The frontend intentionally does not change backend files.

Document metadata and conversation history stored in `localStorage` are conveniences for this browser only; the original file contents are never stored there. Uploads are sent sequentially so each file has independent progress and a failed item can be retried.

Run the API adapter contract tests without installing frontend dependencies with `npm run test:api`.
