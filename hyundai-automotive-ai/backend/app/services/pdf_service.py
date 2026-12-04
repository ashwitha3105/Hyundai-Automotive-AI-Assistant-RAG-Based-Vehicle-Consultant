import re
from pathlib import Path
from typing import Dict, List

import fitz  # PyMuPDF

KNOWN_HYUNDAI_MODELS = [
    (re.compile(r"\balcazar\b", re.IGNORECASE), "Hyundai Alcazar"),
    (re.compile(r"\bcreta\s*n\s*line\b", re.IGNORECASE), "Hyundai Creta N Line"),
    (re.compile(r"\bcreta\s*electric\b", re.IGNORECASE), "Hyundai Creta Electric"),
    (re.compile(r"\bcreta\b", re.IGNORECASE), "Hyundai Creta"),
    (re.compile(r"\bi20\s*n\s*line\b", re.IGNORECASE), "Hyundai i20 N Line"),
    (re.compile(r"\bi20\b", re.IGNORECASE), "Hyundai i20"),
    (re.compile(r"\bgrand\s*i10\s*nios\b", re.IGNORECASE), "Hyundai Grand i10 Nios"),
    (re.compile(r"\baura\b", re.IGNORECASE), "Hyundai Aura"),
    (re.compile(r"\bvenue\s*n\s*line\b", re.IGNORECASE), "Hyundai Venue N Line"),
    (re.compile(r"\bvenue\b", re.IGNORECASE), "Hyundai Venue"),
    (re.compile(r"\bverna\b", re.IGNORECASE), "Hyundai Verna"),
    (re.compile(r"\bexter\b", re.IGNORECASE), "Hyundai Exter"),
    (re.compile(r"\btucson\b", re.IGNORECASE), "Hyundai Tucson"),
    (re.compile(r"\bioniq\s*5\b", re.IGNORECASE), "Hyundai Ioniq 5"),
    (re.compile(r"\bkona\b", re.IGNORECASE), "Hyundai Kona Electric"),
    (re.compile(r"\bsanta\s*fe\b", re.IGNORECASE), "Hyundai Santa Fe"),
]

SECTION_PATTERNS = [
    (re.compile(r"\b(engine|powertrain|displacement|torque|performance)\b", re.I), "Engine Specifications"),
    (re.compile(r"\b(transmission|gearbox|dct|ivt)\b", re.I), "Transmission & Drivetrain"),
    (re.compile(r"\b(safety|adas|airbag|abs|esc|ncap)\b", re.I), "Safety & ADAS"),
    (re.compile(r"\b(exterior|headlamp|alloy\s*wheel|grille)\b", re.I), "Exterior Features"),
    (re.compile(r"\b(interior|cabin|upholstery|seating|cockpit)\b", re.I), "Interior & Seating"),
    (re.compile(r"\b(comfort|ventilated|sunroof|climate)\b", re.I), "Comfort & Convenience"),
    (re.compile(r"\b(technology|infotainment|bluelink|bose|cluster)\b", re.I), "Technology & Connectivity"),
    (re.compile(r"\b(dimension|wheelbase|ground\s*clearance|boot\s*space)\b", re.I), "Dimensions & Capacity"),
    (re.compile(r"\b(variant|trim|prestige|platinum|signature|asta|sportz)\b", re.I), "Variants & Trims"),
]


def clean_extracted_text(raw: str) -> str:
    cleaned = raw.replace("\x00", " ")
    cleaned = re.sub(r"-\s*\n\s*", "", cleaned)
    cleaned = cleaned.replace("\r\n", "\n")
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def detect_section_title(text: str) -> str:
    head = text[:600]
    for pattern, label in SECTION_PATTERNS:
        if pattern.search(head):
            return label
    for pattern, label in SECTION_PATTERNS:
        if pattern.search(text):
            return label
    return "General Overview"


def detect_vehicle_model(filename: str, sample_text: str) -> str:
    norm_name = re.sub(r"[_-]+", " ", filename)
    for pattern, canonical in KNOWN_HYUNDAI_MODELS:
        if pattern.search(norm_name):
            return canonical

    combined = f"{norm_name}\n{re.sub(r'[_-]+', ' ', sample_text[:4000])}"
    for pattern, canonical in KNOWN_HYUNDAI_MODELS:
        if pattern.search(combined):
            return canonical
    return "Hyundai Vehicle (Unspecified Model)"


def extract_pdf_pages(file_path: Path) -> List[Dict]:
    pages: List[Dict] = []
    with fitz.open(str(file_path)) as doc:
        for idx, page in enumerate(doc, start=1):
            raw_text = page.get_text("text")
            cleaned = clean_extracted_text(raw_text)
            if cleaned:
                pages.append(
                    {
                        "page_number": idx,
                        "text": cleaned,
                        "section_title": detect_section_title(cleaned),
                    }
                )
    return pages
