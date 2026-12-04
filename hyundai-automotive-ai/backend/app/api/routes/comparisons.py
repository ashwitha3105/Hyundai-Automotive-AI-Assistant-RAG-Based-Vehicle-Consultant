from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.database.database import get_db
from app.models.user import User
from app.schemas.vehicle import ComparisonRequest
from app.services.comparison_service import build_vehicle_comparison
from app.services.llm_service import generate_llm_response
from app.services.retrieval_service import retrieve_relevant_chunks

router = APIRouter(prefix="/api/comparisons", tags=["Comparisons"])


@router.post("")
async def compare_vehicles(
    payload: ComparisonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    vehicle_a = payload.vehicle_a.strip()
    vehicle_b = payload.vehicle_b.strip()
    if not vehicle_a or not vehicle_b:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both vehicle_a and vehicle_b are required.",
        )

    query_a = f"{vehicle_a} {payload.variant_a or ''} engine transmission dimensions safety comfort technology seating performance"
    query_b = f"{vehicle_b} {payload.variant_b or ''} engine transmission dimensions safety comfort technology seating performance"

    chunks_a = retrieve_relevant_chunks(current_user.id, query_a, [vehicle_a], top_k=8, min_score=0.08)
    chunks_b = retrieve_relevant_chunks(current_user.id, query_b, [vehicle_b], top_k=8, min_score=0.08)

    label_a = f"{vehicle_a} ({payload.variant_a})" if payload.variant_a else vehicle_a
    label_b = f"{vehicle_b} ({payload.variant_b})" if payload.variant_b else vehicle_b

    comparison = build_vehicle_comparison(label_a, label_b, chunks_a, chunks_b)
    llm_res = await generate_llm_response(
        f"Compare {label_a} and {label_b}",
        chunks_a + chunks_b,
        "Produce a side-by-side comparison grounded only in the retrieved brochure excerpts.",
    )

    return {
        **comparison,
        "narrative": llm_res["content"] or comparison["markdown"],
        "provider_used": llm_res["provider"],
        "is_retrieval_only": not llm_res["used_external_llm"],
    }
