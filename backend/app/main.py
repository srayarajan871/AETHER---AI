from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import agents, analytics, auth, chat, documents, feedback, memory, voice
from app.core.config import get_settings
from app.database.session import init_db

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AETHER AI API",
    description="Intelligent AI Assistant, RAG Document Intelligence, Long-Term Memory, and Agent Platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "openai_configured": settings.openai_configured,
        "chat_model": settings.OPENAI_CHAT_MODEL,
        "database_backend": "postgresql" if "postgresql" in settings.DATABASE_URL else "sqlite",
    }


app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(documents.router)
app.include_router(memory.router)
app.include_router(agents.router)
app.include_router(voice.router)
app.include_router(feedback.router)
app.include_router(analytics.router)
