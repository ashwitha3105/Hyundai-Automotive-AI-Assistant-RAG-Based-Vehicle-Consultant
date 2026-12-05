from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[int] = None
    vehicle_model: Optional[str] = None


class SourceCitation(BaseModel):
    documentId: int
    filename: str
    vehicleModel: str
    pageNumber: int
    sectionTitle: str
    excerpt: str
    score: float


class ChatMessageResponse(BaseModel):
    id: int
    session_id: int
    role: str
    content: str
    sources: List[Dict[str, Any]] = []
    intent: Optional[str] = None
    provider_used: Optional[str] = None
    is_retrieval_only: bool = True
    notice: Optional[str] = None
    comparison_data: Optional[Dict[str, Any]] = None
    recommendation_data: Optional[Dict[str, Any]] = None
    created_at: datetime


class ChatResponse(BaseModel):
    session_id: int
    user_message_id: int
    assistant_message: ChatMessageResponse


class ChatSessionResponse(BaseModel):
    id: int
    user_id: int
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0

    model_config = {"from_attributes": True}


class RenameSessionRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)


class FeedbackRequest(BaseModel):
    message_id: int
    rating: int = Field(..., ge=-1, le=1)
    comment: Optional[str] = Field(default=None, max_length=1000)
