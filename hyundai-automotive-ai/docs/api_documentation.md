# API Documentation — Hyundai Automotive AI Assistant

Interactive OpenAPI / Swagger UI is served automatically at `/docs` when running the FastAPI backend (`http://localhost:8000/docs`).

## Authentication
- `POST /api/auth/register` — Register a new user account and receive a JWT access token.
- `POST /api/auth/login` — Authenticate with email & password.
- `GET /api/auth/me` — Return the currently authenticated user profile.

## Documents
- `POST /api/documents/upload` — Multipart PDF upload with validation and automatic background indexing.
- `GET /api/documents` — List documents with optional `search`, `vehicle_model`, and `status` filters.
- `GET /api/documents/{document_id}` — Fetch document metadata and extracted vector chunks.
- `GET /api/documents/{document_id}/file` — Stream the original PDF file to the authenticated owner.
- `DELETE /api/documents/{document_id}` — Delete PDF, DB chunks, and vector embeddings.
- `POST /api/documents/{document_id}/reprocess` — Retry extraction and vector indexing.

## Chat & Sessions
- `POST /api/chat` — Run intent routing + semantic retrieval + RAG generation and persist messages.
- `GET /api/chat/sessions` — List chat sessions for the current user.
- `GET /api/chat/sessions/{session_id}` — Retrieve messages and source citations for a session.
- `PATCH /api/chat/sessions/{session_id}` — Rename a chat session.
- `DELETE /api/chat/sessions/{session_id}` — Delete a chat session.
- `POST /api/chat/feedback` — Submit thumbs up/down feedback on an assistant message.

## Vehicles, Comparisons & Recommendations
- `GET /api/vehicles` — List indexed Hyundai models and chunk counts.
- `GET /api/vehicles/{model}/features` — Retrieve categorized brochure features for a model.
- `POST /api/comparisons` — Compare two Hyundai models or variants side-by-side.
- `POST /api/recommendations` — Generate evidence-based vehicle recommendations from requirements.
- `GET /api/dashboard/stats` — Workspace KPIs, model distribution, recent uploads, and recent chats.
- `GET /api/health` — Service health probe.
