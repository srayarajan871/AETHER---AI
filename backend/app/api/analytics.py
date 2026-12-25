from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.analytics import UsageEvent
from app.models.conversation import Conversation, Message
from app.models.document import Document
from app.models.feedback import MessageFeedback
from app.models.memory import Memory
from app.models.user import User
from app.schemas.analytics import (
    AnalyticsSummaryResponse,
    DailyUsagePoint,
    FeatureUsagePoint,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversations = db.query(Conversation).filter(Conversation.user_id == current_user.id).all()
    conv_ids = [c.id for c in conversations]

    messages = (
        db.query(Message).filter(Message.conversation_id.in_(conv_ids)).all()
        if conv_ids
        else []
    )
    total_documents = db.query(Document).filter(Document.user_id == current_user.id).count()
    total_memories = db.query(Memory).filter(Memory.user_id == current_user.id).count()

    events = db.query(UsageEvent).filter(UsageEvent.user_id == current_user.id).all()
    feedbacks = db.query(MessageFeedback).filter(MessageFeedback.user_id == current_user.id).all()

    assistant_msgs = [m for m in messages if m.role == "assistant"]
    avg_latency = (
        round(sum(m.latency_ms for m in assistant_msgs) / len(assistant_msgs), 1)
        if assistant_msgs
        else 0.0
    )

    total_prompt = sum(e.tokens_prompt for e in events)
    total_completion = sum(e.tokens_completion for e in events)
    total_cost = round(sum(e.estimated_cost_usd for e in events), 6)
    errors_count = sum(1 for e in events if not e.success)

    thumbs_up = sum(1 for f in feedbacks if f.rating == 1)
    thumbs_down = sum(1 for f in feedbacks if f.rating == -1)

    daily_map = defaultdict(lambda: {"messages": 0, "tokens": 0, "cost_usd": 0.0})
    for m in messages:
        day = m.created_at.strftime("%Y-%m-%d")
        daily_map[day]["messages"] += 1
    for e in events:
        day = e.created_at.strftime("%Y-%m-%d")
        daily_map[day]["tokens"] += e.tokens_prompt + e.tokens_completion
        daily_map[day]["cost_usd"] = round(daily_map[day]["cost_usd"] + e.estimated_cost_usd, 6)

    daily_usage = [
        DailyUsagePoint(
            date=day,
            messages=vals["messages"],
            tokens=vals["tokens"],
            cost_usd=vals["cost_usd"],
        )
        for day, vals in sorted(daily_map.items())
    ]

    feature_counts = defaultdict(int)
    for e in events:
        feature_counts[e.feature_name] += 1
    feature_usage = [
        FeatureUsagePoint(feature=feat, count=cnt)
        for feat, cnt in sorted(feature_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    lang_breakdown = defaultdict(int)
    for m in assistant_msgs:
        lang_breakdown[m.detected_language or "en"] += 1

    return AnalyticsSummaryResponse(
        total_conversations=len(conversations),
        total_messages=len(messages),
        total_documents=total_documents,
        total_memories=total_memories,
        avg_response_time_ms=avg_latency,
        total_tokens_prompt=total_prompt,
        total_tokens_completion=total_completion,
        total_tokens=total_prompt + total_completion,
        estimated_cost_usd=total_cost,
        thumbs_up_count=thumbs_up,
        thumbs_down_count=thumbs_down,
        api_errors_count=errors_count,
        daily_usage=daily_usage,
        feature_usage=feature_usage,
        language_breakdown=dict(lang_breakdown),
    )
