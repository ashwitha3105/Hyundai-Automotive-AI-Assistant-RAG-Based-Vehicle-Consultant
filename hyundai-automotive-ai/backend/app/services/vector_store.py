from typing import Any, Dict, List, Optional

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.core.config import get_settings

COLLECTION_NAME = "hyundai_brochures"
_client_instance = None


def get_chroma_client():
    global _client_instance
    if _client_instance is None:
        settings = get_settings()
        _client_instance = chromadb.PersistentClient(
            path=settings.VECTOR_DB_DIR,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
    return _client_instance


def get_brochure_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def upsert_document_chunks(
    document_id: int,
    user_id: int,
    chunks: List[Dict[str, Any]],
    embeddings: List[List[float]],
) -> List[str]:
    collection = get_brochure_collection()
    delete_document_vectors(document_id)

    ids = [f"doc_{document_id}_chunk_{c['chunk_index']}" for c in chunks]
    documents = [c["content"] for c in chunks]
    metadatas = [
        {
            "document_id": document_id,
            "user_id": user_id,
            "vehicle_model": c["vehicle_model"],
            "source_filename": c["source_filename"],
            "page_number": c["page_number"],
            "section_title": c["section_title"],
            "chunk_index": c["chunk_index"],
        }
        for c in chunks
    ]

    collection.upsert(
        ids=ids,
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas,
    )
    return ids


def delete_document_vectors(document_id: int) -> None:
    collection = get_brochure_collection()
    collection.delete(where={"document_id": document_id})


def query_vectors(
    user_id: int,
    query_embedding: List[float],
    vehicle_model: Optional[str] = None,
    document_id: Optional[int] = None,
    top_k: int = 8,
) -> List[Dict[str, Any]]:
    collection = get_brochure_collection()
    where_clauses: List[Dict[str, Any]] = [{"user_id": user_id}]

    if document_id is not None:
        where_clauses.append({"document_id": document_id})
    elif vehicle_model and vehicle_model != "All":
        where_clauses.append({"vehicle_model": vehicle_model})

    where_filter: Dict[str, Any] = (
        where_clauses[0] if len(where_clauses) == 1 else {"$and": where_clauses}
    )

    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where=where_filter,
        include=["documents", "metadatas", "distances"],
    )

    docs = result.get("documents", [[]])[0]
    metas = result.get("metadatas", [[]])[0]
    dists = result.get("distances", [[]])[0]

    items: List[Dict[str, Any]] = []
    for content, meta, dist in zip(docs, metas, dists):
        similarity = max(0.0, 1.0 - float(dist))
        items.append(
            {
                "documentId": int(meta["document_id"]),
                "vehicleModel": str(meta["vehicle_model"]),
                "sourceFilename": str(meta["source_filename"]),
                "pageNumber": int(meta["page_number"]),
                "sectionTitle": str(meta["section_title"]),
                "chunkIndex": int(meta["chunk_index"]),
                "content": content,
                "score": round(similarity, 4),
            }
        )
    return items
