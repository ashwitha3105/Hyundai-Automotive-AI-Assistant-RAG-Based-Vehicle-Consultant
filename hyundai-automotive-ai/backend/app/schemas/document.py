from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel


class DocumentResponse(BaseModel):
    id: int
    user_id: int
    filename: str
    stored_path: str
    vehicle_model: str
    file_size: int
    page_count: int
    chunk_count: int
    upload_date: datetime
    processing_status: str
    processing_error: Optional[str] = None

    model_config = {"from_attributes": True}


class ChunkPreview(BaseModel):
    id: int
    page_number: int
    section_title: str
    chunk_index: int
    content: str

    model_config = {"from_attributes": True}


class DocumentDetailResponse(BaseModel):
    document: DocumentResponse
    chunks: List[ChunkPreview]


class LoadSamplesResponse(BaseModel):
    loaded_count: int
    documents: List[DocumentResponse]
