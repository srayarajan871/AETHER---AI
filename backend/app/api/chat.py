import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.analytics import UsageEvent
from app.models.conversation import Conversation, Message
from app.models.user import User
from app.schemas.chat import (
    ChatRequest,
    ConversationCreate,
    ConversationDetailResponse,
    ConversationResponse,
    ConversationUpdate,
    MessageResponse,
    TranslateRequest,
)
from app.services.llm_service import stream_chat_response
from app.utils.language import get_language_name
from app.utils.rate_limit import rate_limiter

router = APIRouter(prefix="/api", tags=["Chat & Conversations"])
settings = get_settings()


def _serialize_message(m: Message) -> MessageResponse:
    return MessageResponse(
        id=m.id,
        conversation_id=m.conversation_id,
        role=m.role,
        content=m.content,
        citations=json.loads(m.citations_json or "[]"),
        tool_calls=json.loads(m.tool_calls_json or "[]"),
        memories_used=json.loads(m.memories_used_json or "[]"),
        follow_ups=json.loads(m.follow_ups_json or "[]"),
        model_used=m.model_used,
        tokens_prompt=m.tokens_prompt,
        tokens_completion=m.tokens_completion,
        latency_ms=m.latency_ms,
        detected_language=m.detected_language,
        feedback_rating=m.feedback.rating if m.feedback else None,
        created_at=m.created_at,
    )


def _get_user_conversation(db: Session, user_id: str, conversation_id: str) -> Conversation:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conversation_id, Conversation.user_id == user_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


@router.get("/conversations", response_model=List[ConversationResponse])
def list_conversations(
    q: Optional[str] = Query(None, max_length=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Conversation).filter(Conversation.user_id == current_user.id)
    if q and q.strip():
        query = query.filter(Conversation.title.ilike(f"%{q.strip()}%"))
    convs = query.order_by(Conversation.updated_at.desc()).all()
    return [
        ConversationResponse(
            id=c.id,
            title=c.title,
            language=c.language,
            created_at=c.created_at,
            updated_at=c.updated_at,
            message_count=len(c.messages),
        )
        for c in convs
    ]


@router.post("/conversations", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = Conversation(
        user_id=current_user.id,
        title=payload.title or "New Conversation",
        language=payload.language or current_user.preferred_language or "auto",
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationResponse(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=0,
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
def get_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_user_conversation(db, current_user.id, conversation_id)
    return ConversationDetailResponse(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=len(conv.messages),
        messages=[_serialize_message(m) for m in conv.messages],
    )


@router.patch("/conversations/{conversation_id}", response_model=ConversationResponse)
def update_conversation(
    conversation_id: str,
    payload: ConversationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_user_conversation(db, current_user.id, conversation_id)
    if payload.title is not None:
        conv.title = payload.title.strip()
    if payload.language is not None:
        conv.language = payload.language
    db.commit()
    db.refresh(conv)
    return ConversationResponse(
        id=conv.id,
        title=conv.title,
        language=conv.language,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=len(conv.messages),
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_user_conversation(db, current_user.id, conversation_id)
    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted."}


@router.post("/conversations/{conversation_id}/messages")
def send_message(
    conversation_id: str,
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(current_user.id)
    conv = _get_user_conversation(db, current_user.id, conversation_id)

    # Support editing and resending an earlier user prompt
    if payload.edit_message_id:
        target = (
            db.query(Message)
            .filter(
                Message.id == payload.edit_message_id,
                Message.conversation_id == conv.id,
                Message.role == "user",
            )
            .first()
        )
        if not target:
            raise HTTPException(status_code=404, detail="Message to edit not found.")
        # Remove target and any messages after it
        later_msgs = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id, Message.created_at >= target.created_at)
            .all()
        )
        for lm in later_msgs:
            db.delete(lm)
        db.commit()

    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=payload.message.strip(),
    )
    db.add(user_msg)
    db.commit()

    lang_pref = payload.language if payload.language != "auto" else conv.language
    return StreamingResponse(
        stream_chat_response(
            db=db,
            user=current_user,
            conversation=conv,
            user_message_text=payload.message.strip(),
            document_ids=payload.document_ids,
            language_pref=lang_pref,
            use_agent=payload.use_agent,
            confirm_action=payload.confirm_action,
        ),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/conversations/{conversation_id}/regenerate")
def regenerate_last_response(
    conversation_id: str,
    document_ids: List[str] = [],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(current_user.id)
    conv = _get_user_conversation(db, current_user.id, conversation_id)

    messages = (
        db.query(Message)
        .filter(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    if not messages:
        raise HTTPException(status_code=400, detail="No messages to regenerate.")

    if messages[-1].role == "assistant":
        db.delete(messages[-1])
        db.commit()
        messages.pop()

    last_user = next((m for m in reversed(messages) if m.role == "user"), None)
    if not last_user:
        raise HTTPException(status_code=400, detail="No user prompt found to regenerate from.")

    return StreamingResponse(
        stream_chat_response(
            db=db,
            user=current_user,
            conversation=conv,
            user_message_text=last_user.content,
            document_ids=document_ids,
            language_pref=conv.language,
            use_agent=True,
        ),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/translate")
def translate_text(
    payload: TranslateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not settings.openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Translation requires OPENAI_API_KEY to be configured in .env.",
        )

    from openai import OpenAI

    target_name = get_language_name(payload.target_language)
    client_kwargs = {"api_key": settings.OPENAI_API_KEY}
    if settings.OPENAI_BASE_URL.strip():
        client_kwargs["base_url"] = settings.OPENAI_BASE_URL.strip()
    client = OpenAI(**client_kwargs)
    resp = client.chat.completions.create(
        model=settings.OPENAI_CHAT_MODEL,
        messages=[
            {
                "role": "system",
                "content": f"Translate the user's text accurately into {target_name}. Preserve formatting and markdown. Output only the translation.",
            },
            {"role": "user", "content": payload.text},
        ],
    )
    translated = resp.choices[0].message.content or ""
    db.add(
        UsageEvent(
            user_id=current_user.id,
            event_type="translation",
            feature_name="translation",
            model_used=settings.OPENAI_CHAT_MODEL,
            tokens_prompt=resp.usage.prompt_tokens if resp.usage else 0,
            tokens_completion=resp.usage.completion_tokens if resp.usage else 0,
            success=True,
        )
    )
    db.commit()
    return {"translated_text": translated, "target_language": payload.target_language}
