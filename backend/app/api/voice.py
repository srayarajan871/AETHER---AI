from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.analytics import UsageEvent
from app.models.user import User
from app.models.voice import VoiceInteraction

router = APIRouter(prefix="/api/voice", tags=["Voice Assistant"])
settings = get_settings()


class VoiceHistoryCreate(BaseModel):
    transcript: str
    response_text: str = ""
    language: str = "en"
    mode: str = "browser"
    duration_ms: int = 0


class TTSRequest(BaseModel):
    text: str
    voice: str = "alloy"


@router.get("/history")
def list_voice_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(VoiceInteraction)
        .filter(VoiceInteraction.user_id == current_user.id)
        .order_by(VoiceInteraction.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": i.id,
            "transcript": i.transcript,
            "response_text": i.response_text,
            "language": i.language,
            "mode": i.mode,
            "duration_ms": i.duration_ms,
            "created_at": i.created_at,
        }
        for i in items
    ]


@router.post("/history", status_code=status.HTTP_201_CREATED)
def record_voice_interaction(
    payload: VoiceHistoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = VoiceInteraction(
        user_id=current_user.id,
        transcript=payload.transcript,
        response_text=payload.response_text,
        language=payload.language,
        mode=payload.mode,
        duration_ms=payload.duration_ms,
    )
    db.add(item)
    db.add(
        UsageEvent(
            user_id=current_user.id,
            event_type="voice",
            feature_name="voice_interaction",
            success=True,
        )
    )
    db.commit()
    db.refresh(item)
    return {"id": item.id, "created_at": item.created_at}


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    language: str = "en",
    current_user: User = Depends(get_current_user),
):
    if not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OpenAI Whisper transcription requires OPENAI_API_KEY. Use browser speech recognition or text input.",
        )

    from openai import OpenAI

    audio_bytes = await file.read()
    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    transcript = client.audio.transcriptions.create(
        model="whisper-1",
        file=(file.filename or "audio.webm", audio_bytes),
        language=language if language != "auto" else None,
    )
    return {"transcript": transcript.text}


@router.post("/tts")
def text_to_speech(
    payload: TTSRequest,
    current_user: User = Depends(get_current_user),
):
    if not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OpenAI TTS requires OPENAI_API_KEY. Browser speech synthesis is available as fallback.",
        )

    from openai import OpenAI

    client = OpenAI(api_key=settings.OPENAI_API_KEY)
    speech = client.audio.speech.create(
        model="tts-1",
        voice=payload.voice,
        input=payload.text[:4096],
    )
    return Response(content=speech.content, media_type="audio/mpeg")
