from typing import Dict, List


def split_text_with_overlap(
    text: str,
    chunk_size: int = 900,
    chunk_overlap: int = 180,
) -> List[str]:
    normalized = text.strip()
    if not normalized:
        return []
    if len(normalized) <= chunk_size:
        return [normalized]

    safe_overlap = min(chunk_overlap, int(chunk_size * 0.45))
    chunks: List[str] = []
    start = 0

    while start < len(normalized):
        end = min(len(normalized), start + chunk_size)

        if end < len(normalized):
            search_start = max(start + int(chunk_size * 0.65), start)
            window = normalized[search_start:end]
            newline_pos = window.rfind("\n")
            sentence_pos = max(window.rfind(". "), window.rfind("? "), window.rfind("! "))
            space_pos = window.rfind(" ")

            if newline_pos > 0:
                end = search_start + newline_pos + 1
            elif sentence_pos > 0:
                end = search_start + sentence_pos + 1
            elif space_pos > 0:
                end = search_start + space_pos

        piece = normalized[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= len(normalized):
            break
        next_start = end - safe_overlap
        start = next_start if next_start > start else end

    return chunks


def chunk_extracted_pages(
    pages: List[Dict],
    vehicle_model: str,
    source_filename: str,
    chunk_size: int = 900,
    chunk_overlap: int = 180,
) -> List[Dict]:
    results: List[Dict] = []
    idx = 0
    for page in pages:
        for piece in split_text_with_overlap(page["text"], chunk_size, chunk_overlap):
            results.append(
                {
                    "vehicle_model": vehicle_model,
                    "source_filename": source_filename,
                    "page_number": page["page_number"],
                    "section_title": page["section_title"],
                    "chunk_index": idx,
                    "content": piece,
                }
            )
            idx += 1
    return results
