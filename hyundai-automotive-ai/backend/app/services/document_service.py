import os
import uuid
from pathlib import Path
from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import logger
from app.database.database import SessionLocal
from app.models.document import Document, DocumentChunk
from app.services.embedding_service import embed_texts
from app.services.pdf_service import detect_vehicle_model, extract_pdf_pages
from app.services.vector_store import delete_document_vectors, upsert_document_chunks
from app.utils.file_validation import resolve_confined_upload_path, validate_pdf_bytes
from app.utils.text_chunking import chunk_extracted_pages


def process_document_background(document_id: int, user_id: int, override_model: Optional[str] = None) -> None:
    settings = get_settings()
    db = SessionLocal()
    try:
        doc = (
            db.query(Document)
            .filter(Document.id == document_id, Document.user_id == user_id)
            .first()
        )
        if not doc:
            return

        doc.processing_status = "Processing"
        doc.processing_error = None
        db.commit()

        file_path = resolve_confined_upload_path(settings.UPLOAD_DIR, doc.stored_path)
        pages = extract_pdf_pages(file_path)
        if not pages:
            raise ValueError(
                "No extractable text was found in this PDF. Scanned image-only PDFs cannot be indexed."
            )

        sample_text = "\n".join(p["text"] for p in pages[:3])
        detected_model = (
            override_model.strip()
            if override_model and override_model.strip() and override_model.strip() != "Auto-detect"
            else detect_vehicle_model(doc.filename, sample_text)
        )

        chunks = chunk_extracted_pages(
            pages=pages,
            vehicle_model=detected_model,
            source_filename=doc.filename,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
        )
        if not chunks:
            raise ValueError("Document extraction produced zero chunks.")

        texts_to_embed = [
            f"{c['vehicle_model']} {c['section_title']}\n{c['content']}" for c in chunks
        ]
        embeddings = embed_texts(texts_to_embed)
        chroma_ids = upsert_document_chunks(document_id, user_id, chunks, embeddings)

        db.query(DocumentChunk).filter(DocumentChunk.document_id == document_id).delete()
        for c, chroma_id in zip(chunks, chroma_ids):
            db.add(
                DocumentChunk(
                    document_id=document_id,
                    user_id=user_id,
                    vehicle_model=c["vehicle_model"],
                    source_filename=c["source_filename"],
                    page_number=c["page_number"],
                    section_title=c["section_title"],
                    chunk_index=c["chunk_index"],
                    chroma_id=chroma_id,
                    content=c["content"],
                )
            )

        doc.vehicle_model = detected_model
        doc.page_count = len(pages)
        doc.chunk_count = len(chunks)
        doc.processing_status = "Indexed"
        doc.processing_error = None
        db.commit()
    except Exception as exc:
        logger.error("Failed processing document %s: %s", document_id, exc)
        db.rollback()
        try:
            delete_document_vectors(document_id)
        except Exception:
            pass
        doc = db.query(Document).filter(Document.id == document_id).first()
        if doc:
            doc.processing_status = "Failed"
            doc.processing_error = str(exc)
            doc.chunk_count = 0
            db.commit()
    finally:
        db.close()


def save_uploaded_document(
    db: Session,
    user_id: int,
    filename: str,
    content_type: str,
    data: bytes,
    vehicle_model: Optional[str] = None,
) -> Document:
    settings = get_settings()
    valid, error_msg, sanitized_name = validate_pdf_bytes(
        filename, content_type, data, settings.max_upload_bytes
    )
    if not valid:
        raise ValueError(error_msg)

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    unique_filename = f"{uuid.uuid4()}.pdf"
    target_path = resolve_confined_upload_path(settings.UPLOAD_DIR, unique_filename)
    target_path.write_bytes(data)

    initial_model = (
        vehicle_model.strip()
        if vehicle_model and vehicle_model.strip() and vehicle_model.strip() != "Auto-detect"
        else detect_vehicle_model(sanitized_name, "")
    )

    doc = Document(
        user_id=user_id,
        filename=sanitized_name,
        stored_path=unique_filename,
        vehicle_model=initial_model,
        file_size=len(data),
        processing_status="Uploaded",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def list_documents(
    db: Session,
    user_id: int,
    search: Optional[str] = None,
    vehicle_model: Optional[str] = None,
    status: Optional[str] = None,
) -> List[Document]:
    query = db.query(Document).filter(Document.user_id == user_id)
    if vehicle_model and vehicle_model != "All":
        query = query.filter(Document.vehicle_model == vehicle_model)
    if status and status != "All":
        query = query.filter(Document.processing_status == status)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            (Document.filename.ilike(term)) | (Document.vehicle_model.ilike(term))
        )
    return query.order_by(Document.upload_date.desc(), Document.id.desc()).all()


def delete_document(db: Session, document_id: int, user_id: int) -> bool:
    settings = get_settings()
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == user_id)
        .first()
    )
    if not doc:
        return False

    try:
        file_path = resolve_confined_upload_path(settings.UPLOAD_DIR, doc.stored_path)
        if file_path.exists():
            file_path.unlink()
    except Exception:
        pass

    try:
        delete_document_vectors(document_id)
    except Exception:
        pass

    db.delete(doc)
    db.commit()
    return True


def load_sample_documents_for_user(db: Session, user_id: int) -> List[Document]:
    candidate_dirs = [
        Path(__file__).resolve().parents[3] / "sample_documents",
        Path.cwd() / "sample_documents",
        Path.cwd().parent / "sample_documents",
    ]
    sample_dir = next((d for d in candidate_dirs if d.is_dir()), None)
    if sample_dir is None:
        return []

    existing_names = {
        row[0]
        for row in db.query(Document.filename).filter(Document.user_id == user_id).all()
    }

    created_docs: List[Document] = []
    for pdf_path in sorted(sample_dir.glob("*.pdf")):
        if pdf_path.name in existing_names:
            continue
        data = pdf_path.read_bytes()
        doc = save_uploaded_document(
            db=db,
            user_id=user_id,
            filename=pdf_path.name,
            content_type="application/pdf",
            data=data,
        )
        created_docs.append(doc)

    return created_docs
