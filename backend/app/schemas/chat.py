from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class ConversationCreate(BaseModel):
    title: Optional[str] = Field("New Conversation", max_length=255)
    language: Optional[str] = Field("auto", pattern="^(auto|en|ta|hi|es|fr)$")


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    language: Optional[str] = Field(None, pattern="^(auto|en|ta|hi|es|fr)$")


class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    citations: List[Dict[str, Any]] = []
    tool_calls: List[Dict[str, Any]] = []
    memories_used: List[Dict[str, Any]] = []
    follow_ups: List[str] = []
    model_used: str = ""
    tokens_prompt: int = 0
    tokens_completion: int = 0
    latency_ms: int = 0
    detected_language: str = "en"
    feedback_rating: Optional[int] = None
    created_at: datetime


class ConversationResponse(BaseModel):
    id: str
    title: str
    language: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ConversationDetailResponse(ConversationResponse):
    messages: List[MessageResponse] = []


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=32000)
    document_ids: List[str] = []
    language: str = Field("auto", pattern="^(auto|en|ta|hi|es|fr)$")
    use_agent: bool = True
    edit_message_id: Optional[str] = None
    confirm_action: bool = False


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=16000)
    target_language: str = Field(..., pattern="^(en|ta|hi|es|fr)$")
