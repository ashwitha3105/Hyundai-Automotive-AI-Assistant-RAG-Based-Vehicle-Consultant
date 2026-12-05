import re
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.document import Document
from app.services.comparison_service import build_variant_comparison, build_vehicle_comparison
from app.services.llm_service import generate_llm_response
from app.services.recommendation_service import evaluate_vehicle_recommendation
from app.services.retrieval_service import retrieve_relevant_chunks

MODEL_PATTERNS = [
    (re.compile(r"\balcazar\b", re.I), "Hyundai Alcazar"),
    (re.compile(r"\bcreta\s*n\s*line\b", re.I), "Hyundai Creta N Line"),
    (re.compile(r"\bcreta\b", re.I), "Hyundai Creta"),
    (re.compile(r"\bi20\b", re.I), "Hyundai i20"),
    (re.compile(r"\bgrand\s*i10\s*nios\b", re.I), "Hyundai Grand i10 Nios"),
    (re.compile(r"\baura\b", re.I), "Hyundai Aura"),
    (re.compile(r"\bvenue\b", re.I), "Hyundai Venue"),
    (re.compile(r"\bverna\b", re.I), "Hyundai Verna"),
    (re.compile(r"\bexter\b", re.I), "Hyundai Exter"),
    (re.compile(r"\btucson\b", re.I), "Hyundai Tucson"),
    (re.compile(r"\bioniq\s*5\b", re.I), "Hyundai Ioniq 5"),
]


def route_intent(query: str) -> Dict[str, Any]:
    models = [canon for pat, canon in MODEL_PATTERNS if pat.search(query)]
    priorities: List[str] = []
    if re.search(r"\bsafety|airbag|adas|ncap\b", query, re.I):
        priorities.append("Safety")
    if re.search(r"\bcomfort|sunroof|ventilated|family|spacious\b", query, re.I):
        priorities.append("Comfort & Space")
    if re.search(r"\btech|bluelink|infotainment|bose\b", query, re.I):
        priorities.append("Technology")
    if re.search(r"\bmileage|fuel|cng|kmpl\b", query, re.I):
        priorities.append("Fuel Efficiency")
    if re.search(r"\bperformance|turbo|torque|bhp|power\b", query, re.I):
        priorities.append("Performance")

    fam_match = re.search(r"(\d+)\s*(?:member|people|seater|person|family)", query, re.I)
    family_size = int(fam_match.group(1)) if fam_match else None

    has_auto = bool(models) or bool(
        re.search(
            r"\b(hyundai|car|suv|sedan|hatchback|vehicle|brochure|variant|engine|safety|comfort|technology|compare|recommend|family|feature|spec)\b",
            query,
            re.I,
        )
    )
    if not has_auto:
        return {"intent": "unsupported_or_unrelated", "models": [], "requirements": {}}

    if re.search(r"\bvariant|variants|trim|trims\b", query, re.I) and re.search(r"\bcompare|vs|difference\b", query, re.I):
        intent = "variant_comparison"
    elif re.search(
        r"\b(recommend|which\s+(?:is|one\s+is|vehicle\s+is|hyundai\s+(?:vehicle|car)\s+is)\s+(?:better|best)|should\s+i\s+(?:choose|buy)|best\s+for)\b",
        query,
        re.I,
    ):
        intent = "recommendation"
    elif len(models) >= 2 or re.search(r"\b(compare|comparison|vs\.?|versus)\b", query, re.I):
        intent = "vehicle_comparison"
    elif re.search(r"\b(safety|airbag|adas|ncap)\b", query, re.I):
        intent = "safety_query"
    elif re.search(r"\b(comfort|sunroof|ventilated|seating)\b", query, re.I):
        intent = "comfort_query"
    elif re.search(r"\b(technology|infotainment|bluelink|bose)\b", query, re.I):
        intent = "technology_query"
    elif re.search(r"\b(performance|engine|torque|bhp|transmission)\b", query, re.I):
        intent = "performance_query"
    elif re.search(r"\b(spec|specification|dimension|wheelbase|boot)\b", query, re.I):
        intent = "vehicle_specification_query"
    else:
        intent = "vehicle_feature_query"

    return {
        "intent": intent,
        "models": models,
        "requirements": {"family_size": family_size, "priorities": priorities},
    }


def _to_citations(chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen = set()
    citations = []
    for c in chunks:
        key = (c["documentId"], c["pageNumber"])
        if key in seen:
            continue
        seen.add(key)
        citations.append(
            {
                "documentId": c["documentId"],
                "filename": c["sourceFilename"],
                "vehicleModel": c["vehicleModel"],
                "pageNumber": c["pageNumber"],
                "sectionTitle": c["sectionTitle"],
                "excerpt": c["content"][:320],
                "score": c["score"],
            }
        )
    return citations


def _synthesize_features(model_label: str, chunks: List[Dict[str, Any]]) -> str:
    lines = [f"## {model_label} – Brochure Highlights", ""]
    for c in chunks[:6]:
        lines.append(f"### {c['sectionTitle']} (Page {c['pageNumber']})")
        lines.append(f"- {c['content'][:280]}")
        lines.append("")
    lines.append("### Sources")
    seen = set()
    for c in chunks:
        key = (c["sourceFilename"], c["pageNumber"])
        if key not in seen:
            seen.add(key)
            lines.append(f"- **{c['sourceFilename']}** — Page {c['pageNumber']} · {c['sectionTitle']}")
    return "\n".join(lines)


async def run_rag_pipeline(
    db: Session,
    user_id: int,
    query: str,
    vehicle_filter: Optional[str] = None,
) -> Dict[str, Any]:
    routed = route_intent(query)
    intent = routed["intent"]
    models = routed["models"]

    if intent == "unsupported_or_unrelated":
        return {
            "answer": "I can only answer questions related to Hyundai vehicles, features, specifications, comparisons, and buyer recommendations based on your uploaded brochures.",
            "intent": intent,
            "provider_used": "intent_router",
            "is_retrieval_only": True,
            "sources": [],
        }

    indexed_rows = (
        db.query(Document.vehicle_model)
        .filter(Document.user_id == user_id, Document.processing_status == "Indexed")
        .distinct()
        .all()
    )
    indexed_models = [r[0] for r in indexed_rows]
    if not indexed_models:
        return {
            "answer": "The uploaded brochures do not provide sufficient information to answer this accurately. Please upload and index Hyundai PDF brochures first.",
            "intent": intent,
            "provider_used": "retrieval_only",
            "is_retrieval_only": True,
            "sources": [],
        }

    if intent == "vehicle_comparison":
        pair = models[:2] if len(models) >= 2 else indexed_models[:2]
        if len(pair) < 2:
            return {
                "answer": "Please specify two Hyundai models and upload indexed brochures for both.",
                "intent": intent,
                "provider_used": "retrieval_only",
                "is_retrieval_only": True,
                "sources": [],
            }
        chunks_a = retrieve_relevant_chunks(user_id, query, [pair[0]], top_k=6, min_score=0.1)
        chunks_b = retrieve_relevant_chunks(user_id, query, [pair[1]], top_k=6, min_score=0.1)
        combined = chunks_a + chunks_b
        if not combined:
            return {
                "answer": "The uploaded brochures do not provide sufficient information to answer this accurately.",
                "intent": intent,
                "provider_used": "retrieval_only",
                "is_retrieval_only": True,
                "sources": [],
            }
        comp = build_vehicle_comparison(pair[0], pair[1], chunks_a, chunks_b)
        llm_res = await generate_llm_response(query, combined, f"Compare {pair[0]} and {pair[1]} with a markdown table.")
        return {
            "answer": llm_res["content"] or comp["markdown"],
            "intent": intent,
            "provider_used": llm_res["provider"],
            "is_retrieval_only": not llm_res["used_external_llm"],
            "notice": llm_res.get("notice"),
            "sources": _to_citations(combined),
            "comparison_data": {
                "vehicleA": comp["vehicleA"],
                "vehicleB": comp["vehicleB"],
                "rows": comp["rows"],
            },
        }

    if intent == "variant_comparison":
        target = models if models else ([vehicle_filter] if vehicle_filter and vehicle_filter != "All" else None)
        chunks = retrieve_relevant_chunks(user_id, f"{query} variants trims", target, top_k=8, min_score=0.1)
        if not chunks:
            return {
                "answer": "The uploaded brochures do not provide sufficient information to answer this accurately.",
                "intent": intent,
                "provider_used": "retrieval_only",
                "is_retrieval_only": True,
                "sources": [],
            }
        label = target[0] if target else chunks[0]["vehicleModel"]
        fallback = build_variant_comparison(label, chunks)
        llm_res = await generate_llm_response(query, chunks, "Compare variants explicitly present in the excerpts.")
        return {
            "answer": llm_res["content"] or fallback,
            "intent": intent,
            "provider_used": llm_res["provider"],
            "is_retrieval_only": not llm_res["used_external_llm"],
            "notice": llm_res.get("notice"),
            "sources": _to_citations(chunks),
        }

    if intent == "recommendation":
        candidates = models if models else indexed_models
        chunks_by_model: Dict[str, List[Dict[str, Any]]] = {}
        all_chunks: List[Dict[str, Any]] = []
        for m in candidates:
            mc = retrieve_relevant_chunks(user_id, query, [m], top_k=5, min_score=0.1)
            if mc:
                chunks_by_model[m] = mc
                all_chunks.extend(mc)
        if not all_chunks:
            return {
                "answer": "The uploaded brochures do not provide sufficient information to answer this accurately.",
                "intent": intent,
                "provider_used": "retrieval_only",
                "is_retrieval_only": True,
                "sources": [],
            }
        rec = evaluate_vehicle_recommendation(routed["requirements"], chunks_by_model)
        llm_res = await generate_llm_response(query, all_chunks[:10], "Recommend only using brochure evidence.")
        return {
            "answer": llm_res["content"] or rec["markdown"],
            "intent": intent,
            "provider_used": llm_res["provider"],
            "is_retrieval_only": not llm_res["used_external_llm"],
            "notice": llm_res.get("notice"),
            "sources": _to_citations(all_chunks),
            "recommendation_data": {
                "recommendedModel": rec["recommendedModel"],
                "candidates": rec["candidates"],
                "missingRequirements": rec["missingRequirements"],
            },
        }

    scope = models if models else ([vehicle_filter] if vehicle_filter and vehicle_filter != "All" else None)
    chunks = retrieve_relevant_chunks(user_id, query, scope, top_k=12 if scope else 8)
    if not chunks:
        return {
            "answer": "The uploaded brochures do not provide sufficient information to answer this accurately.",
            "intent": intent,
            "provider_used": "retrieval_only",
            "is_retrieval_only": True,
            "sources": [],
        }

    label = scope[0] if scope else chunks[0]["vehicleModel"]
    fallback = _synthesize_features(label, chunks)
    llm_res = await generate_llm_response(query, chunks)
    return {
        "answer": llm_res["content"] or fallback,
        "intent": intent,
        "provider_used": llm_res["provider"],
        "is_retrieval_only": not llm_res["used_external_llm"],
        "notice": llm_res.get("notice"),
        "sources": _to_citations(chunks),
    }
