from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.database.database import get_db
from app.models.document import Document, DocumentChunk
from app.models.user import User
from app.schemas.document import DocumentDetailResponse, DocumentResponse, LoadSamplesResponse
from app.services.document_service import (
    delete_document,
    list_documents,
    load_sample_documents_for_user,
    process_document_background,
    save_uploaded_document,
)
from app.utils.file_validation import resolve_confined_upload_path

router = APIRouter(prefix="/api/documents", tags=["Documents"])


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    vehicle_model: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = await file.read()
    try:
        doc = save_uploaded_document(
            db=db,
            user_id=current_user.id,
            filename=file.filename or "brochure.pdf",
            content_type=file.content_type or "application/pdf",
            data=data,
            vehicle_model=vehicle_model,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    background_tasks.add_task(process_document_background, doc.id, current_user.id, vehicle_model)
    return doc


@router.post("/load-samples", response_model=LoadSamplesResponse, status_code=status.HTTP_201_CREATED)
def load_samples(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    loaded = load_sample_documents_for_user(db=db, user_id=current_user.id)
    for doc in loaded:
        background_tasks.add_task(process_document_background, doc.id, current_user.id, None)
    return LoadSamplesResponse(loaded_count=len(loaded), documents=loaded)


@router.get("", response_model=List[DocumentResponse])
def get_documents(
    search: Optional[str] = Query(default=None),
    vehicle_model: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_documents(db, current_user.id, search, vehicle_model, status_filter)


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document_detail(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == document_id, DocumentChunk.user_id == current_user.id)
        .order_by(DocumentChunk.page_number.asc(), DocumentChunk.chunk_index.asc())
        .all()
    )
    return {"document": doc, "chunks": chunks}


@router.get("/{document_id}/file")
def download_document_file(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    file_path = resolve_confined_upload_path(settings.UPLOAD_DIR, doc.stored_path)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source PDF missing on disk.")
    return FileResponse(path=str(file_path), media_type="application/pdf", filename=doc.filename)


@router.delete("/{document_id}")
def remove_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = delete_document(db, document_id, current_user.id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return {"deleted": True, "id": document_id}


@router.post("/{document_id}/reprocess", response_model=DocumentResponse)
def reprocess_document(
    document_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    doc.processing_status = "Uploaded"
    doc.processing_error = None
    db.commit()
    db.refresh(doc)

    background_tasks.add_task(process_document_background, doc.id, current_user.id, None)
    return doc
