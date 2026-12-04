from urllib.parse import unquote

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.database import get_db
from app.models.document import Document
from app.models.user import User
from app.services.rag_service import run_rag_pipeline

router = APIRouter(prefix="/api/vehicles", tags=["Vehicles"])


@router.get("")
def list_indexed_vehicles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(
            Document.vehicle_model,
            func.count(Document.id),
            func.coalesce(func.sum(Document.page_count), 0),
            func.coalesce(func.sum(Document.chunk_count), 0),
            func.max(Document.upload_date),
        )
        .filter(Document.user_id == current_user.id, Document.processing_status == "Indexed")
        .group_by(Document.vehicle_model)
        .order_by(Document.vehicle_model.asc())
        .all()
    )
    return [
        {
            "vehicle_model": r[0],
            "document_count": r[1],
            "total_pages": int(r[2]),
            "total_chunks": int(r[3]),
            "last_updated": r[4].isoformat() if r[4] else None,
        }
        for r in rows
    ]


@router.get("/{model}/features")
async def get_vehicle_features(
    model: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    decoded_model = unquote(model)
    rag = await run_rag_pipeline(
        db=db,
        user_id=current_user.id,
        query=f"List all features of {decoded_model}",
        vehicle_filter=decoded_model,
    )
    return {
        "vehicle_model": decoded_model,
        "summary": rag["answer"],
        "sources": rag["sources"],
        "provider_used": rag["provider_used"],
    }
