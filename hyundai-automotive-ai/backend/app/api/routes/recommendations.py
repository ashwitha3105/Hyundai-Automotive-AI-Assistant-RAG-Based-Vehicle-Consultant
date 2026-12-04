from typing import Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.database import get_db
from app.models.document import Document
from app.models.user import User
from app.schemas.vehicle import RecommendationRequest
from app.services.llm_service import generate_llm_response
from app.services.recommendation_service import evaluate_vehicle_recommendation
from app.services.retrieval_service import retrieve_relevant_chunks

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations"])


@router.post("")
async def recommend_vehicle(
    payload: RecommendationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    indexed_rows = (
        db.query(Document.vehicle_model)
        .filter(Document.user_id == current_user.id, Document.processing_status == "Indexed")
        .distinct()
        .all()
    )
    indexed_models = [r[0] for r in indexed_rows]
    candidates = payload.models if payload.models else indexed_models

    chunks_by_model: Dict[str, List[dict]] = {}
    all_chunks: List[dict] = []

    for model in candidates:
        query = f"{model} {' '.join(payload.priorities)} {payload.usage or ''} seating safety comfort boot engine"
        mc = retrieve_relevant_chunks(current_user.id, query, [model], top_k=6, min_score=0.08)
        if mc:
            chunks_by_model[model] = mc
            all_chunks.extend(mc)

    evaluation = evaluate_vehicle_recommendation(
        {
            "budget": payload.budget,
            "family_size": payload.family_size,
            "usage": payload.usage,
            "priorities": payload.priorities,
        },
        chunks_by_model,
    )

    llm_res = await generate_llm_response(
        f"Recommend Hyundai vehicle for family_size={payload.family_size}, usage={payload.usage}, priorities={payload.priorities}",
        all_chunks[:10],
        "Recommend strictly from uploaded brochure evidence with trade-offs and sources.",
    )

    return {
        **evaluation,
        "narrative": llm_res["content"] or evaluation["markdown"],
        "provider_used": llm_res["provider"],
        "is_retrieval_only": not llm_res["used_external_llm"],
    }
