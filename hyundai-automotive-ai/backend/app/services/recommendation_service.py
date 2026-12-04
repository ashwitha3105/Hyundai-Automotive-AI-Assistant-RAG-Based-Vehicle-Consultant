import re
from typing import Any, Dict, List, Optional


def evaluate_vehicle_recommendation(
    requirements: Dict[str, Any],
    chunks_by_model: Dict[str, List[Dict[str, Any]]],
) -> Dict[str, Any]:
    candidates: List[Dict[str, Any]] = []
    missing: List[str] = []

    if not requirements.get("budget"):
        missing.append("target budget")
    if not requirements.get("family_size"):
        missing.append("passenger / family size")
    if not requirements.get("usage"):
        missing.append("primary driving usage (city vs highway)")

    priorities = requirements.get("priorities") or []
    family_size: Optional[int] = requirements.get("family_size")

    for model, chunks in chunks_by_model.items():
        if not chunks:
            continue
        full_text = "\n".join(c["content"] for c in chunks)
        reasons: List[str] = []
        trade_offs: List[str] = []
        score = 0

        if family_size and family_size >= 6:
            if re.search(r"\b(6-seater|7-seater|3rd\s*row|captain\s*seats)\b", full_text, re.I):
                score += 30
                reasons.append("Brochure confirms 6-seater / 7-seater three-row configuration.")
            elif re.search(r"\b5-seater\b", full_text, re.I):
                trade_offs.append("Brochure lists a 5-seater configuration.")

        if "Safety" in priorities or family_size:
            m = re.search(r"[^.\n]*\b(airbag|adas|esc|abs|isofix|ncap|tpms)\b[^.\n]*", full_text, re.I)
            if m:
                score += 20
                reasons.append(f"Safety evidence: {m.group(0).strip()[:150]}.")

        if "Comfort & Space" in priorities or family_size:
            m = re.search(r"[^.\n]*\b(ventilated|sunroof|rear\s*ac|boot\s*space|wheelbase|legroom)\b[^.\n]*", full_text, re.I)
            if m:
                score += 18
                reasons.append(f"Comfort & space: {m.group(0).strip()[:150]}.")

        if "Technology" in priorities:
            m = re.search(r"[^.\n]*\b(bluelink|touchscreen|infotainment|bose|digital\s*cluster)\b[^.\n]*", full_text, re.I)
            if m:
                score += 15
                reasons.append(f"Technology: {m.group(0).strip()[:150]}.")

        if "Fuel Efficiency" in priorities:
            m = re.search(r"[^.\n]*\b(cng|mileage|kmpl|ivt|kappa|petrol)\b[^.\n]*", full_text, re.I)
            if m:
                score += 15
                reasons.append(f"Efficiency: {m.group(0).strip()[:150]}.")

        if "Performance" in priorities:
            m = re.search(r"[^.\n]*\b(turbo|gdi|crdi|dct|torque|bhp|ps)\b[^.\n]*", full_text, re.I)
            if m:
                score += 15
                reasons.append(f"Performance: {m.group(0).strip()[:150]}.")

        avg_rel = sum(c["score"] for c in chunks) / len(chunks)
        score += round(avg_rel * 20)

        if not reasons:
            reasons.append(f"Matched {len(chunks)} relevant brochure excerpt(s) for {model}.")

        seen_src = set()
        sources = []
        for c in chunks:
            k = (c["sourceFilename"], c["pageNumber"])
            if k not in seen_src:
                seen_src.add(k)
                sources.append(
                    {
                        "filename": c["sourceFilename"],
                        "pageNumber": c["pageNumber"],
                        "sectionTitle": c["sectionTitle"],
                    }
                )

        candidates.append(
            {
                "vehicleModel": model,
                "score": score,
                "matchedReasons": reasons,
                "tradeOffs": trade_offs,
                "sources": sources,
            }
        )

    candidates.sort(key=lambda c: c["score"], reverse=True)
    if not candidates:
        return {
            "recommendedModel": None,
            "candidates": [],
            "missingRequirements": missing,
            "markdown": "The uploaded brochures do not provide sufficient information to answer this accurately.",
        }

    top = candidates[0]
    lines = [
        "## Recommendation",
        "",
        f"Recommended vehicle: **{top['vehicleModel']}**",
        "",
        "### Why it matches your requirements",
        *[f"- {r}" for r in top["matchedReasons"]],
    ]

    if top["tradeOffs"] or len(candidates) > 1:
        lines.extend(["", "### Important trade-offs"])
        for t in top["tradeOffs"]:
            lines.append(f"- {t}")
        if len(candidates) > 1:
            alt = candidates[1]
            lines.append(f"- Alternative evaluated: **{alt['vehicleModel']}** — {alt['matchedReasons'][0]}")

    if missing:
        lines.extend(
            [
                "",
                "### Follow-up questions",
                f"To refine this recommendation from the brochures, please share your **{', '.join(missing)}**.",
            ]
        )

    lines.extend(["", "### Sources"])
    for s in top["sources"]:
        lines.append(f"- **{s['filename']}** — Page {s['pageNumber']} · {s['sectionTitle']}")

    return {
        "recommendedModel": top["vehicleModel"],
        "candidates": candidates,
        "missingRequirements": missing,
        "markdown": "\n".join(lines),
    }
