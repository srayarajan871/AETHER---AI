from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class MemoryCreate(BaseModel):
    content: str = Field(..., min_length=2, max_length=1000)
    category: str = Field("general", pattern="^(preference|fact|project|goal|general)$")
    importance: float = Field(0.7, ge=0.0, le=1.0)


class MemoryUpdate(BaseModel):
    content: Optional[str] = Field(None, min_length=2, max_length=1000)
    category: Optional[str] = Field(None, pattern="^(preference|fact|project|goal|general)$")
    importance: Optional[float] = Field(None, ge=0.0, le=1.0)


class MemoryResponse(BaseModel):
    id: str
    content: str
    category: str
    importance: float
    source_conversation_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
