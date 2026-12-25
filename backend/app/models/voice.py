import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text

from app.database.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class VoiceInteraction(Base):
    __tablename__ = "voice_interactions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    transcript = Column(Text, nullable=False)
    response_text = Column(Text, default="", nullable=False)
    language = Column(String(20), default="en", nullable=False)
    mode = Column(String(20), default="browser", nullable=False)  # browser | openai_whisper
    duration_ms = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
