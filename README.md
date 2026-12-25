# AETHER AI — Intelligent AI Assistant & Agent Platform

AETHER AI is a full-stack AI workspace combining real-time streaming conversational AI, PDF/DOCX/TXT Retrieval-Augmented Generation (RAG) with page-level citations, user-isolated long-term memory, controlled AI agent tool calling, voice interaction, multilingual support, and live usage analytics.

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite, Lucide Icons, `react-markdown`
- **Backend**: Python 3.12, FastAPI, SQLAlchemy, SSE Streaming, PyJWT, bcrypt
- **AI & Vector Search**: OpenAI-compatible LLM & embedding client (supports OpenAI and Google Gemini endpoints) + FAISS user-isolated vector stores with local hash-embedding fallback
- **Databases**: PostgreSQL (Docker / production) or SQLite (zero-config local development), Redis (rate limiting with in-memory fallback)

## Local Setup

### 1. Environment Variables
```bash
cp .env.example .env
# Set OPENAI_API_KEY (and optional OPENAI_BASE_URL / OPENAI_CHAT_MODEL) in .env
```

### 2. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8010
```
API docs: `http://localhost:8010/docs`

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5174`

### 4. Tests & RAG Evaluation
```bash
pytest -v tests/backend/test_api.py tests/evaluation/rag_eval.py
```

## Docker Deployment
```bash
cp .env.example .env
docker compose up --build -d
```
