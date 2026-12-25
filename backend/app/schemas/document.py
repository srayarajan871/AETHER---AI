from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class DocumentResponse(BaseModel):
    id: str
    original_filename: str
    file_type: str
    file_size_bytes: int
    page_count: int
    chunk_count: int
    status: str
    error_message: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentChunkMatch(BaseModel):
    document_id: str
    document_name: str
    page_number: int
    chunk_index: int
    excerpt: str
    score: float


class DocumentSearchRequest(BaseModel):
    query: str
    document_ids: List[str] = []
    top_k: int = 5
