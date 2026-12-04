from typing import Any, Dict, List, Optional

from app.core.config import get_settings
from app.services.embedding_service import embed_query
from app.services.vector_store import query_vectors


def retrieve_relevant_chunks(
    user_id: int,
    query: str,
    vehicle_models: Optional[List[str]] = None,
    top_k: Optional[int] = None,
    min_score: Optional[float] = None,
) -> List[Dict[str, Any]]:
    settings = get_settings()
    k = top_k or settings.RETRIEVAL_TOP_K
    threshold = min_score if min_score is not None else settings.RETRIEVAL_MIN_SCORE
    q_embedding = embed_query(query)

    candidates: List[Dict[str, Any]] = []
    if vehicle_models:
        for model in vehicle_models:
            candidates.extend(
                query_vectors(
                    user_id=user_id,
                    query_embedding=q_embedding,
                    vehicle_model=model,
                    top_k=k,
                )
            )
    else:
        candidates = query_vectors(
            user_id=user_id,
            query_embedding=q_embedding,
            top_k=k,
        )

    filtered = [c for c in candidates if c["score"] >= threshold]
    filtered.sort(key=lambda c: c["score"], reverse=True)

    deduped: List[Dict[str, Any]] = []
    seen = set()
    for item in filtered:
        fp = " ".join(item["content"][:140].lower().split())
        if fp in seen:
            continue
        seen.add(fp)
        deduped.append(item)
        if len(deduped) >= k:
            break

    return deduped
