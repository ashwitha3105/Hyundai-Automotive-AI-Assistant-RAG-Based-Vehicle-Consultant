# System Architecture — Hyundai Automotive AI Assistant

## 1. High-Level Overview
The application follows a decoupled two-tier architecture:
- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS + Recharts + React Markdown. Communicates with the backend via Axios with in-memory `Authorization: Bearer` JWT tokens.
- **Backend (`backend/`)**: FastAPI + SQLAlchemy (SQLite by default, PostgreSQL via `DATABASE_URL`) + PyMuPDF + SentenceTransformers + ChromaDB + Ollama / OpenAI-compatible LLM integration.

## 2. Relational Database Schema
- `users`: Stores registered user accounts (`id`, `full_name`, `email`, `password_hash`, `created_at`).
- `documents`: Stores PDF metadata and processing lifecycle (`Uploaded`, `Processing`, `Indexed`, `Failed`, `processing_error`).
- `document_chunks`: Stores chunk metadata (`document_id`, `vehicle_model`, `page_number`, `section_title`, `chunk_index`, `chroma_id`).
- `chat_sessions` & `messages`: Stores multi-turn conversation history, intent classification, provider used, and serialized JSON source citations.
- `feedback`: Stores thumbs-up / thumbs-down user ratings per assistant message.

## 3. Security Controls
- Passwords hashed with bcrypt; hashes never returned in API responses.
- JWT expiration enforced on every protected endpoint (`get_current_user`).
- Strict owner-scoping (`user_id`) on all document queries, vector metadata filters, PDF downloads, and chat sessions.
- Uploaded filenames sanitized and confined to `UPLOAD_DIR` to prevent path traversal.
