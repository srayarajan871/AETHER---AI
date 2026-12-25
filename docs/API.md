# AETHER AI — API Reference

Interactive OpenAPI documentation is served automatically by FastAPI at `/docs` and `/redoc`.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user and return JWT.
- `POST /api/auth/login` — Authenticate with email & password, returning JWT.
- `GET /api/auth/me` — Fetch current authenticated user profile.
- `PATCH /api/auth/me` — Update name, theme (`dark`|`light`), preferred language, or `memory_enabled`.
- `POST /api/auth/logout` — Logout acknowledgement.

## Chat & Conversations (`/api/conversations`)
- `GET /api/conversations?q=` — List and search user conversations.
- `POST /api/conversations` — Create a conversation.
- `GET /api/conversations/{id}` — Get conversation with full message history.
- `PATCH /api/conversations/{id}` — Rename or change conversation language.
- `DELETE /api/conversations/{id}` — Delete conversation.
- `POST /api/conversations/{id}/messages` — Stream AI response via SSE (`status`, `memories`, `citations`, `tool_start`, `tool_result`, `tool_error`, `confirmation_required`, `token`, `done`).
- `POST /api/conversations/{id}/regenerate` — Regenerate last assistant response via SSE.
- `POST /api/translate` — Translate text to `en`, `ta`, `hi`, `es`, or `fr`.

## Documents & RAG (`/api/documents`)
- `GET /api/documents` — List user's uploaded documents.
- `POST /api/documents/upload` — Upload & index PDF, DOCX, or TXT (max 20 MB).
- `POST /api/documents/search` — Semantic vector search across user documents.
- `DELETE /api/documents/{id}` — Delete document and remove from FAISS index.

## Long-Term Memory (`/api/memories`)
- `GET /api/memories` — List user memories.
- `POST /api/memories` — Manually add a memory.
- `PATCH /api/memories/{id}` — Edit memory content/category.
- `DELETE /api/memories/{id}` — Delete a memory.

## AI Agent (`/api/agents`)
- `GET /api/agents/tools` — List controlled tools (`calculator`, `datetime_utility`, `web_search`, `summarize_text`, `extract_structured_info`, `generate_report`).
- `POST /api/agents/execute` — Execute a tool with optional `confirm_action` for state-modifying actions.

## Voice, Feedback & Analytics
- `GET /api/voice/history`, `POST /api/voice/history`, `POST /api/voice/transcribe`, `POST /api/voice/tts`
- `POST /api/feedback` — Submit thumbs up (`1`) or down (`-1`) and optional comment.
- `GET /api/analytics/summary` — Retrieve real recorded usage metrics.
