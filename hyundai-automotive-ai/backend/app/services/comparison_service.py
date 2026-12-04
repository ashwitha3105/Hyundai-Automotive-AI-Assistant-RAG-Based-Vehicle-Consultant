import re
from typing import Any, Dict, List

SPEC_EXTRACTORS = [
    ("Engine", re.compile(r"\b(engine|turbo|gdi|crdi|mpfi|kappa|cc|litre|powertrain)\b", re.I)),
    ("Transmission", re.compile(r"\b(transmission|gearbox|dct|ivt|amt|manual|automatic|speed)\b", re.I)),
    ("Performance", re.compile(r"\b(ps|bhp|kw|nm|torque|power|mileage|kmpl)\b", re.I)),
    ("Dimensions", re.compile(r"\b(length|width|height|wheelbase|ground\s*clearance|boot\s*space|mm|litres)\b", re.I)),
    ("Seating", re.compile(r"\b(seater|6-seater|7-seater|5-seater|captain\s*seat|bench|seating)\b", re.I)),
    ("Safety", re.compile(r"\b(airbag|adas|abs|ebd|esc|vsm|isofix|tpms|camera|360|ncap)\b", re.I)),
    ("Comfort", re.compile(r"\b(ventilated|sunroof|panoramic|climate|dual\s*zone|ac\s*vent|armrest|cruise)\b", re.I)),
    ("Technology", re.compile(r"\b(infotainment|touchscreen|bluelink|bose|speaker|digital\s*cluster|wireless|carplay)\b", re.I)),
]


def _extract_spec_evidence(chunks: List[Dict[str, Any]], pattern: re.Pattern) -> str:
    if not chunks:
        return "Not specified in uploaded brochures"
    snippets: List[str] = []
    for chunk in chunks:
        parts = re.split(r"\n|(?<=[.;])\s+", chunk["content"])
        for part in parts:
            line = part.strip()
            if len(line) >= 6 and pattern.search(line):
                clean = re.sub(r"\s+", " ", line.replace("|", "/"))[:180]
                if clean.lower() not in [s.lower() for s in snippets]:
                    snippets.append(clean)
                if len(snippets) >= 2:
                    break
        if len(snippets) >= 2:
            break
    return "; ".join(snippets) if snippets else "Not specified in uploaded brochures"


def build_vehicle_comparison(
    vehicle_a: str,
    vehicle_b: str,
    chunks_a: List[Dict[str, Any]],
    chunks_b: List[Dict[str, Any]],
) -> Dict[str, Any]:
    rows = []
    for category, pattern in SPEC_EXTRACTORS:
        val_a = _extract_spec_evidence(chunks_a, pattern)
        val_b = _extract_spec_evidence(chunks_b, pattern)
        rows.append(
            {
                "category": category,
                "vehicleAValue": val_a,
                "vehicleBValue": val_b,
                "differs": val_a.lower() != val_b.lower(),
            }
        )

    lines = [
        f"## {vehicle_a} vs {vehicle_b}",
        "",
        f"| Specification | {vehicle_a} | {vehicle_b} |",
        "|---|---|---|",
        *[f"| **{r['category']}** | {r['vehicleAValue']} | {r['vehicleBValue']} |" for r in rows],
    ]

    seen = set()
    sources = []
    for chunk in chunks_a + chunks_b:
        key = (chunk["sourceFilename"], chunk["pageNumber"])
        if key not in seen:
            seen.add(key)
            sources.append(
                {
                    "filename": chunk["sourceFilename"],
                    "vehicleModel": chunk["vehicleModel"],
                    "pageNumber": chunk["pageNumber"],
                    "sectionTitle": chunk["sectionTitle"],
                }
            )

    if sources:
        lines.extend(["", "### Sources"])
        for s in sources:
            lines.append(f"- **{s['filename']}** ({s['vehicleModel']}) — Page {s['pageNumber']} · {s['sectionTitle']}")

    return {
        "vehicleA": vehicle_a,
        "vehicleB": vehicle_b,
        "rows": rows,
        "markdown": "\n".join(lines),
        "sources": sources,
    }


def build_variant_comparison(vehicle_model: str, chunks: List[Dict[str, Any]]) -> str:
    if not chunks:
        return "The uploaded brochures do not provide sufficient information to answer this accurately."

    variant_regex = re.compile(
        r"\b(Executive|Prestige|Platinum|Signature|Knight|Adventure|SX\(O\)|SX|S\(O\)|EX|Era|Magna|Sportz|Asta\(O\)|Asta|N6|N8|N10)\b"
    )
    evidence: Dict[str, List[str]] = {}
    for chunk in chunks:
        for line in re.split(r"\n|(?<=[.;])\s+", chunk["content"]):
            line = line.strip()
            if not line:
                continue
            matches = variant_regex.findall(line)
            for v in set(matches):
                bucket = evidence.setdefault(v, [])
                entry = f"{line[:180]} (Page {chunk['pageNumber']})"
                if entry not in bucket and len(bucket) < 5:
                    bucket.append(entry)

    if not evidence:
        lines = [
            f"## {vehicle_model} – Variant Comparison",
            "",
            "The uploaded brochures did not contain an explicit variant matrix in the retrieved excerpts. Details retrieved:",
            "",
            *[f"- **Page {c['pageNumber']} ({c['sectionTitle']}):** {c['content'][:240]}" for c in chunks[:4]],
        ]
        return "\n".join(lines)

    lines = [
        f"## {vehicle_model} – Variant Comparison (From Uploaded Brochures)",
        "",
        "| Variant | Brochure-Supported Highlights |",
        "|---|---|",
    ]
    for variant, items in evidence.items():
        lines.append(f"| **{variant}** | {' · '.join(i.replace('|', '/') for i in items)} |")

    lines.extend(["", "### Sources"])
    seen = set()
    for c in chunks:
        key = (c["sourceFilename"], c["pageNumber"])
        if key not in seen:
            seen.add(key)
            lines.append(f"- **{c['sourceFilename']}** — Page {c['pageNumber']} · {c['sectionTitle']}")
    return "\n".join(lines)
