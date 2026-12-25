## Initial Prompt for Frontend Dev
```aiignore
Context:
I have a Spring Boot backend application (brain-wrought-backend) in the current project root. The backend source is in `src/` and uses Spring AI with pgvector, Ollama embeddings, and Gemini chat. The backend may have some incomplete or missing endpoints/features, so first inspect the existing controllers, DTOs, and services under `src/` to understand the actual API contract before building the frontend.

Goal:
Create a complete, end-to-end frontend application for Brain-wrought using ReactJS + TailwindCSS, placing ALL new frontend code strictly inside the existing `Frontend/` folder.

CRITICAL CONSTRAINTS (MUST FOLLOW):
- DO NOT modify, delete, or touch anything outside the `Frontend/` directory. Do not modify `src/`, `pom.xml`, `application*.yml`, `docker-compose.yml`, `init.sql`, or any backend files.
- The existing folder is named `Frontend` (capital F) and its screenshots subfolder is `Frontend/Screenshots` (capital S). Do NOT create a new lowercase `frontend/` folder, and do NOT delete or overwrite `Frontend/Screenshots/`.
- You may READ backend files in `src/` to match API paths, request/response shapes, and field names.
- If a backend endpoint required by the UI is missing or incomplete, do NOT change the backend; instead, create a clearly documented API adapter/service layer in `Frontend/` and note the missing endpoint in `Frontend/README.md`.
- Work only inside `Frontend/`. Request confirmation before any destructive action.

Reference screenshots (read ALL 4 files inside `Frontend/Screenshots/` first):
- @Frontend/Screenshots/5fe2008b-64db-406a-94f9-cb73e61ea7b3.png
- @Frontend/Screenshots/264f76f6-17d4-40ac-b319-26b516e7b22d.jpg
- @Frontend/Screenshots/fc480105-2d7f-4790-9d6f-808b1c91431c.png
- @Frontend/Screenshots/Screenshot 2026-08-08 at 5.22.23 PM.png

UI Design Requirements (from screenshots):
- Dark theme with deep purple/indigo background and orange/purple gradient accents.
- Left sidebar: Brain-wrought logo ("Read · Understand · Create"), Home, Knowledge Base, Chat History, Settings, Upload Document drag-and-drop card ("PDF, DOCX, TXT, and more"), Browse Files button, and "Recent Documents" list with file type badges, sizes, dates, and 3-dot menu.
- Top bar: "AI Systems Operational" green status pill, "Search documents... ⌘K" search input, theme toggle, user avatar.
- Main dashboard (Home): "Brain-wrought — Your AI-Powered Document Assistant" hero, 4 feature template cards (Summarize Documents, Ask Questions, Extract Insights, Work Smarter), and bottom chat input ("Ask a question about your documents...", Enter to send / Shift+Enter new line, "Powered by Brain-wrought").
- Chat view: User message bubble, AI response card with Markdown, source citation pills (e.g., `[MANIT_Syllabus.pdf (p. 2)]`), action buttons (copy, thumbs up/down, regenerate).
- Semantic Vector Similarity Search modal: "Semantic Vector Similarity Search — Find relevant concepts, clauses, or facts across your documents", search input with Filters dropdown, gradient Search button, and empty state illustration.
- Document Detail / Chunks modal (light/white card): Document title, ID, status badge (`INDEXED`), 4 stat cards (File Size, Vector Chunks, Total Pages, Uploaded), "INDEXED VECTOR CHUNKS" list showing `Chunk #0`, `Chunk #1`, etc. with content preview, plus "Delete Document", "Close", and "Chat with Document" buttons.

Required features:
1. Document Upload:
   - Upload single or multiple documents using file dialog or drag-and-drop.
   - Show progress bar during upload/processing.
   - Refresh "Recent Documents" list with metadata (file name, size, status, chunk count, total pages).
2. User Chat Section:
   - Chat interface to ask questions against uploaded documents.
   - Render Markdown responses cleanly.
   - Show citations/sources (file name + page number) when available.
   - Support context selector ("Context: All Documents (12)" dropdown).
3. Templates / Semantic Search:
   - Provide the 4 feature template cards from the screenshot.
   - Semantic Vector Similarity Search modal for searching concepts, clauses, or facts across chunks.
4. Document Chunks Viewer:
   - Modal/drawer showing document metadata, total chunks, total pages, and full list of indexed vector chunks (Chunk #0, #1, ...).
   - Include Delete Document and Chat with Document actions.

Technical requirements:
- Keep the entire frontend in the existing `Frontend/` folder.
- Use latest stable React (Vite recommended) + TailwindCSS + standard libraries (axios/fetch, react-router-dom, react-markdown, lucide-react icons).
- Configure API base URL or Vite proxy to talk to the backend at `http://localhost:8081`.
- Handle CORS, loading states, empty states, and errors gracefully.
- Match the screenshots' layout, colors, spacing, and typography as closely as possible.

Deliverable:
- A fully working React + TailwindCSS frontend inside `Frontend/`.
- A short `Frontend/README.md` explaining how to run it, the API base URL, and any missing/incomplete backend endpoints.

```
