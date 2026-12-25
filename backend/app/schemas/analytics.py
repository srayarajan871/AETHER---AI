from typing import Dict, List

from pydantic import BaseModel


class DailyUsagePoint(BaseModel):
    date: str
    messages: int
    tokens: int
    cost_usd: float


class FeatureUsagePoint(BaseModel):
    feature: str
    count: int


class AnalyticsSummaryResponse(BaseModel):
    total_conversations: int
    total_messages: int
    total_documents: int
    total_memories: int
    avg_response_time_ms: float
    total_tokens_prompt: int
    total_tokens_completion: int
    total_tokens: int
    estimated_cost_usd: float
    thumbs_up_count: int
    thumbs_down_count: int
    api_errors_count: int
    daily_usage: List[DailyUsagePoint]
    feature_usage: List[FeatureUsagePoint]
    language_breakdown: Dict[str, int]
