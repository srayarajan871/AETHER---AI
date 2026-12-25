# AETHER AI — Intelligent AI Assistant & Agent Platform

AETHER AI is a full-stack AI workspace combining real-time streaming conversational AI, PDF/DOCX/TXT Retrieval-Augmented Generation (RAG) with page-level citations, user-isolated long-term memory, controlled AI agent tool calling, voice interaction, multilingual support, and live usage analytics.

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite, Lucide Icons, `react-markdown`
- **Backend**: Python 3.12, FastAPI, SQLAlchemy, SSE Streaming, PyJWT, bcrypt
- **AI & Vector Search**: OpenAI-compatible LLM & embedding client (supports OpenAI and Google Gemini endpoints) + FAISS user-isolated vector stores with local hash-embedding fallback
- **Databases**: PostgreSQL (Docker / production) or SQLite (zero-config local development), Redis (rate limiting with in-memory fallback)

## Project Structure

```
aether-ai/
├── backend/
│   ├── app/
│   │   ├── api/         # FastAPI routers (auth, chat, documents, memory, agents, voice, feedback, analytics)
│   │   ├── agents/      # Controlled AST calculator, datetime, web search, summarize, extract, report tools
│   │   ├── core/        # Settings & JWT/bcrypt security
│   │   ├── database/    # SQLAlchemy engine & session initialization
│   │   ├── memory/      # Long-term memory extraction & retrieval
│   │   ├── models/      # ORM models (User, Conversation, Message, Document, Memory, Feedback, UsageEvent)
│   │   ├── rag/         # PDF/DOCX/TXT ingestion, chunking, embeddings, FAISS vector store
│   │   ├── schemas/     # Pydantic request/response schemas
│   │   ├── services/    # Streaming LLM + RAG + Agent orchestrator
│   │   └── utils/       # Language detection, rate limiter, cost estimation
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/  # Sidebar, HomeView, ChatView, RightPanel, KnowledgeBaseView, AnalyticsView, SettingsView
│   │   ├── context/     # AuthContext, ToastContext
│   │   ├── pages/       # AuthPage
│   │   ├── services/    # Typed REST & SSE client
│   │   └── types/       # TypeScript definitions
│   └── package.json
├── tests/
│   ├── backend/         # FastAPI integration & user-isolation tests
│   └── evaluation/      # RAG retrieval, citation & hallucination evaluation suite
├── docker/              # Backend & Frontend Dockerfiles + Nginx config
├── docs/                # API documentation
├── .env.example
└── docker-compose.yml
```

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
