import os
import re
from pathlib import Path
from typing import Tuple

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/octet-stream",
}


def sanitize_filename(raw_name: str) -> str:
    base = os.path.basename(raw_name or "hyundai_brochure.pdf")
    cleaned = re.sub(r"[^\w.\- ]+", "_", base)
    cleaned = re.sub(r"\s+", "_", cleaned)
    cleaned = re.sub(r"_+", "_", cleaned)[:140]
    if not cleaned or cleaned == ".pdf":
        cleaned = "hyundai_brochure.pdf"
    if not cleaned.lower().endswith(".pdf"):
        cleaned = f"{cleaned}.pdf"
    return cleaned


def resolve_confined_upload_path(upload_dir: str, stored_filename: str) -> Path:
    base_dir = Path(upload_dir).resolve()
    safe_name = os.path.basename(stored_filename)
    resolved = (base_dir / safe_name).resolve()
    if not str(resolved).startswith(str(base_dir) + os.sep):
        raise ValueError("Unsafe file path rejected.")
    return resolved


def validate_pdf_bytes(
    filename: str,
    content_type: str,
    data: bytes,
    max_bytes: int,
) -> Tuple[bool, str, str]:
    sanitized = sanitize_filename(filename)

    if not filename or not filename.lower().endswith(".pdf"):
        return False, "Only .pdf files are supported.", sanitized

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        return False, f"Unsupported MIME type: {content_type}.", sanitized

    if len(data) == 0:
        return False, "Uploaded PDF file is empty.", sanitized

    if len(data) > max_bytes:
        max_mb = round(max_bytes / (1024 * 1024))
        return False, f"File exceeds the maximum upload limit of {max_mb} MB.", sanitized

    header = data[:1024].decode("latin1", errors="ignore")
    if "%PDF-" not in header:
        return False, "File failed PDF magic-header validation (%PDF- missing).", sanitized

    full_probe = data.decode("latin1", errors="ignore")
    if "obj" not in full_probe or "endobj" not in full_probe or "%%EOF" not in full_probe:
        return False, "PDF file appears corrupted or incomplete.", sanitized

    return True, "", sanitized
