# Hyundai Automotive AI Assistant

**Cyepro Solutions — Technical Assessment Submission**

An enterprise-grade, Retrieval-Augmented Generation (RAG) automotive intelligence assistant built for analyzing official Hyundai PDF brochures, comparing vehicles and variants side-by-side, and generating strictly evidence-based customer recommendations with page-level source citations.

---

## 1. Project Overview
Dealership consultants and automotive buyers need accurate answers grounded in manufacturer brochures without hallucinated specifications. The **Hyundai Automotive AI Assistant** ingests official Hyundai PDF brochures, indexes page-level chunks into persistent vector storage, routes customer queries across 10 specialized automotive intents, and returns formatted answers backed by verifiable brochure citations.

## 2. Features
- **Secure Authentication**: Registration, password strength validation, bcrypt hashing, JWT access tokens, protected routes, and strict owner-scoped data access.
- **PDF Brochure Management**: Drag-and-drop PDF upload, 1-click **Load Sample Brochures** loader (`Alcazar`, `Creta`, `i20`, `Aura`), extension/MIME/magic-byte validation, automatic background extraction (`Uploaded` -> `Processing` -> `Indexed` / `Failed`), chunk inspection, reprocessing retry, search/model filters, and safe deletion.
- **Real RAG Pipeline**: Page-by-page PDF extraction, sentence-aware overlapping chunking, SentenceTransformer embeddings, persistent ChromaDB vector storage, relevance threshold gating, and multi-provider LLM synthesis (Ollama, OpenAI-compatible API, or clearly labeled retrieval-only fallback).
- **10-Intent Automotive Agent & Rich Chat Cards**: Handles feature queries, specification queries, variant comparisons, vehicle-to-vehicle comparisons (rendering inline specification matrices), buyer recommendations (rendering ranked vehicle match cards), safety, comfort, technology, performance, clear-conversation reset, and out-of-scope rejection.
- **Comparison & Recommendation Studios**: Dedicated views for normalized specification matrices (highlighting differences and marking missing values as *"Not specified in uploaded brochures"*) and customer requirement matching.
- **Analytics Dashboard**: Live KPI counts, **Quick Assessment Scenarios** launcher, Recharts chunk distribution by Hyundai model, recent uploads, and recent consultations.

## 3. Technology Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide React, Recharts, React Markdown (`remark-gfm`).
- **Backend**: Python 3.11+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy, Alembic.
- **Database**: SQLite (zero-config local default) + PostgreSQL support via `DATABASE_URL`.
- **Document & AI Stack**: PyMuPDF (`fitz`), `sentence-transformers/all-MiniLM-L6-v2`, ChromaDB persistent vector store, Ollama (local LLM), optional OpenAI-compatible API.

## 4. Architecture
See [`docs/architecture.md`](docs/architecture.md) for relational schema diagrams, tenant isolation rules, and security boundaries.

## 5. Folder Structure
```text
hyundai-automotive-ai/
├── backend/
│   ├── app/
│   │   ├── api/routes/         # auth, users, documents, chat, vehicles, comparisons, recommendations
│   │   ├── core/               # config, security, logging
│   │   ├── database/           # SQLAlchemy engine & init_db
│   │   ├── models/             # User, Document, DocumentChunk, ChatSession, Message, Feedback
│   │   ├── schemas/            # Pydantic request/response contracts
│   │   ├── services/           # PDF, embeddings, ChromaDB, retrieval, LLM, RAG, comparison, recommendation
│   │   └── utils/              # file validation, overlapping text chunker
│   ├── alembic/                # Alembic migration environment & 0001_initial_schema.py
│   ├── tests/                  # pytest test suite
│   ├── uploads/
│   ├── vector_db/
│   ├── requirements.txt
│   ├── .env.example
│   └── alembic.ini
├── frontend/
│   ├── public/logo.svg
│   ├── src/
│   │   ├── components/         # common, layout, chat, documents, dashboard
│   │   ├── context/            # AuthContext
│   │   ├── hooks/              # useAuth, useChat
│   │   ├── pages/              # Login, Register, Dashboard, Chat, Documents, CompareVehicles, Recommendations, Settings
│   │   ├── services/           # Axios API clients
│   │   ├── types/
│   │   └── utils/
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── architecture.md
│   ├── api_documentation.md
│   └── rag_pipeline.md
├── sample_documents/
│   ├── Hyundai_Alcazar_Brochure.pdf
│   ├── Hyundai_Creta_Brochure.pdf
│   ├── Hyundai_i20_Brochure.pdf
│   ├── Hyundai_Aura_Brochure.pdf
│   └── README.md
├── docker-compose.yml
├── Dockerfile
├── README.md
└── LICENSE
```

## 6. Prerequisites
- Python 3.11+ (`python --version`)
- Node.js 20+ and npm (`node --version`, `npm --version`)
- Optional: [Ollama](https://ollama.com/) installed locally for local LLM generation

## 7. Installation
Clone or open the repository in VS Code, then install dependencies for both backend and frontend (see Sections 10 & 11).

## 8. Environment Configuration
1. **Backend**:
   ```bash
   cd backend
   copy .env.example .env   # Windows PowerShell/CMD (or cp .env.example .env on macOS/Linux)
   ```
   Update `JWT_SECRET_KEY` with a strong random secret. Set `LLM_PROVIDER=ollama` (default) or `openai` (with `OPENAI_API_KEY`) or `retrieval_only`.
2. **Frontend**:
   ```bash
   cd frontend
   copy .env.example .env
   ```

## 9. Database Setup & Alembic Migrations
The SQLite database (`hyundai_ai.db`) initializes automatically on first FastAPI startup via `init_db()`, or you can run Alembic migrations explicitly:
```powershell
cd backend
alembic upgrade head
```
To switch to PostgreSQL, set `DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/hyundai_ai` in `backend/.env`.

## 10. Backend Startup (Windows VS Code)
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
- Backend API: `http://localhost:8000`
- Swagger OpenAPI Docs: `http://localhost:8000/docs`

## 11. Frontend Startup (Windows VS Code)
```powershell
cd frontend
npm install
npm run dev
```
- Frontend App: `http://localhost:5173`

## 12. Ollama Setup (Recommended Local LLM)
1. Install Ollama from https://ollama.com/download.
2. Pull the default model configured in `.env`:
   ```bash
   ollama pull llama3.1:8b
   ```
3. Ensure Ollama is running (`ollama serve`) on `http://localhost:11434`.
4. If Ollama is stopped or unavailable, the backend transparently falls back to clearly labeled **Retrieval-Grounded Synthesis** without fabricating answers.

## 13. PDF Upload & Sample Brochure Instructions
1. Register or sign in on `/register` or `/login`.
2. Navigate to **Brochures** (`/documents`).
3. Click **Load Sample Brochures** to queue the 4 bundled sample PDFs (`Alcazar`, `Creta`, `i20`, `Aura`), OR drag and drop your own official Hyundai PDF brochures.
4. Watch real status progression (`Uploaded` -> `Processing` -> `Indexed`). Use the inspect icon to view extracted page chunks, or retry if a PDF fails validation.

## 14. How RAG Works
See [`docs/rag_pipeline.md`](docs/rag_pipeline.md) for chunking parameters, embedding generation, ChromaDB metadata filtering, relevance thresholds, and prompt grounding rules.

## 15. API Documentation
See [`docs/api_documentation.md`](docs/api_documentation.md) or visit `http://localhost:8000/docs` while running the backend.

## 16. Testing Instructions
Run the backend `pytest` suite:
```powershell
cd backend
venv\Scripts\activate
pytest -v
```
Run frontend TypeScript & Vite build verification:
```powershell
cd frontend
npm run build
```

## 17. Troubleshooting
- **CORS errors**: Confirm `CORS_ORIGINS` in `backend/.env` includes `http://localhost:5173`.
- **PDF marked `Failed`**: Scanned image-only PDFs without an embedded text layer cannot be extracted by PyMuPDF; ensure digital manufacturer brochures are uploaded.
- **Ollama connection error**: Confirm `ollama serve` is active on port `11434`, or set `LLM_PROVIDER=retrieval_only`.

## 18. GitHub Deployment Instructions
```bash
git init
git add .
git commit -m "feat: Hyundai Automotive AI Assistant assessment submission"
git branch -M main
git remote add origin https://github.com/<your-username>/hyundai-automotive-ai.git
git push -u origin main
```

## 19. Production Deployment Guide
- **Backend**: Use `DATABASE_URL` pointing to managed PostgreSQL, set a 64+ char `JWT_SECRET_KEY`, and deploy via `Dockerfile` (`uvicorn app.main:app --host 0.0.0.0 --port 8000`) or `docker compose up -d`.
- **Frontend**: Build static assets with `npm run build` and serve `dist/` behind Nginx, Vercel, or Cloud Run with `VITE_API_BASE_URL` pointing to your production API origin.

## 20. Demo Video Recording Instructions
1. Start Ollama, FastAPI (`uvicorn app.main:app --reload`), and Vite (`npm run dev`).
2. Record at 1080p covering: (a) User registration & login, (b) Uploading Hyundai Alcazar, Creta, i20, and Aura PDFs and showing `Indexed` status, (c) Running all 5 assessment chat scenarios with source citation inspection, (d) Side-by-side comparison matrix, and (e) Evidence-based recommendation workflow.
