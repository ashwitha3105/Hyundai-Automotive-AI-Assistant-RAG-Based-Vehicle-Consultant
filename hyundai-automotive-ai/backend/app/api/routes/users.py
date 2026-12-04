from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.database.database import get_db
from app.models.chat import ChatSession
from app.models.document import Document
from app.models.message import Message
from app.models.user import User
from app.schemas.auth import UserResponse

router = APIRouter(tags=["Users & Dashboard"])


@router.get("/api/users/me", response_model=UserResponse)
def read_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/api/dashboard/stats")
def dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total_docs = db.query(Document).filter(Document.user_id == current_user.id).count()
    indexed_docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id, Document.processing_status == "Indexed")
        .count()
    )
    failed_docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id, Document.processing_status == "Failed")
        .count()
    )
    total_chunks = (
        db.query(func.coalesce(func.sum(Document.chunk_count), 0))
        .filter(Document.user_id == current_user.id)
        .scalar()
        or 0
    )
    total_conversations = db.query(ChatSession).filter(ChatSession.user_id == current_user.id).count()
    total_messages = (
        db.query(Message)
        .join(ChatSession, ChatSession.id == Message.session_id)
        .filter(ChatSession.user_id == current_user.id)
        .count()
    )

    recent_uploads = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.upload_date.desc())
        .limit(5)
        .all()
    )
    recent_chats = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.updated_at.desc())
        .limit(5)
        .all()
    )

    dist_rows = (
        db.query(
            Document.vehicle_model,
            func.count(Document.id),
            func.coalesce(func.sum(Document.chunk_count), 0),
        )
        .filter(Document.user_id == current_user.id)
        .group_by(Document.vehicle_model)
        .all()
    )

    return {
        "total_documents": total_docs,
        "indexed_documents": indexed_docs,
        "failed_documents": failed_docs,
        "total_chunks": int(total_chunks),
        "total_conversations": total_conversations,
        "total_messages": total_messages,
        "recent_uploads": [
            {
                "id": d.id,
                "filename": d.filename,
                "vehicle_model": d.vehicle_model,
                "file_size": d.file_size,
                "processing_status": d.processing_status,
                "upload_date": d.upload_date.isoformat(),
                "chunk_count": d.chunk_count,
            }
            for d in recent_uploads
        ],
        "recent_chats": [
            {
                "id": c.id,
                "title": c.title,
                "updated_at": c.updated_at.isoformat(),
                "message_count": len(c.messages),
            }
            for c in recent_chats
        ],
        "model_distribution": [
            {"model": row[0], "documents": row[1], "chunks": int(row[2])}
            for row in dist_rows
        ],
    }


@router.get("/api/settings/runtime")
def runtime_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    doc_count = db.query(Document).filter(Document.user_id == current_user.id).count()
    return {
        "llm_provider": settings.LLM_PROVIDER,
        "ollama_base_url": settings.OLLAMA_BASE_URL,
        "ollama_model": settings.OLLAMA_MODEL,
        "openai_model": settings.OPENAI_MODEL,
        "has_openai_key": bool(settings.OPENAI_API_KEY),
        "has_gemini_key": False,
        "chunk_size": settings.CHUNK_SIZE,
        "chunk_overlap": settings.CHUNK_OVERLAP,
        "retrieval_top_k": settings.RETRIEVAL_TOP_K,
        "retrieval_min_score": settings.RETRIEVAL_MIN_SCORE,
        "max_upload_mb": settings.MAX_UPLOAD_MB,
        "indexed_documents": doc_count,
    }
