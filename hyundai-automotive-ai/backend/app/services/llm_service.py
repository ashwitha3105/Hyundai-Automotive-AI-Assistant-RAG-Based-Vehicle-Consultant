from typing import Any, Dict, List, Optional

import httpx

from app.core.config import get_settings

SYSTEM_PROMPT = """You are the Hyundai Automotive AI Assistant for Cyepro Solutions.
Strict Evidence Rules:
1. Answer ONLY using facts explicitly present in the provided Hyundai brochure excerpts.
2. Never fabricate engine specs, horsepower, torque, mileage, airbags, dimensions, prices, or variant availability.
3. For missing comparison values, state "Not specified in uploaded brochures".
4. Always cite brochure filenames and page numbers in a "### Sources" section."""


def _build_prompt(query: str, chunks: List[Dict[str, Any]], extra_instruction: Optional[str] = None) -> str:
    excerpts = "\n\n---\n\n".join(
        f"[Excerpt {i+1}] Document: {c['sourceFilename']} | Model: {c['vehicleModel']} | Page: {c['pageNumber']} | Section: {c['sectionTitle']}\n{c['content']}"
        for i, c in enumerate(chunks)
    )
    prefix = f"Task Instructions:\n{extra_instruction}\n\n" if extra_instruction else ""
    return f"{prefix}User Question: {query}\n\nBrochure Excerpts:\n{excerpts}"


async def generate_llm_response(
    query: str,
    chunks: List[Dict[str, Any]],
    extra_instruction: Optional[str] = None,
) -> Dict[str, Any]:
    if not chunks:
        return {"used_external_llm": False, "provider": "retrieval_only", "content": None}

    settings = get_settings()
    prompt = _build_prompt(query, chunks, extra_instruction)
    provider = settings.LLM_PROVIDER.lower()

    if provider == "ollama":
        url = f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "stream": False,
                        "options": {"temperature": 0.1},
                        "messages": [
                            {"role": "system", "content": SYSTEM_PROMPT},
                            {"role": "user", "content": prompt},
                        ],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    content = (data.get("message") or {}).get("content", "").strip()
                    if content:
                        return {
                            "used_external_llm": True,
                            "provider": f"ollama:{settings.OLLAMA_MODEL}",
                            "content": content,
                        }
                return {
                    "used_external_llm": False,
                    "provider": "retrieval_only",
                    "content": None,
                    "notice": f"Ollama returned status {resp.status_code}. Providing clearly labeled retrieval-only synthesis.",
                }
        except Exception:
            return {
                "used_external_llm": False,
                "provider": "retrieval_only",
                "content": None,
                "notice": f"Ollama service at {settings.OLLAMA_BASE_URL} is unavailable. Providing clearly labeled retrieval-only synthesis.",
            }

    if provider == "openai" and settings.OPENAI_API_KEY:
        url = f"{settings.OPENAI_BASE_URL.rstrip('/')}/chat/completions"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": settings.OPENAI_MODEL,
                        "temperature": 0.1,
                        "messages": [
                            {"role": "system", "content": SYSTEM_PROMPT},
                            {"role": "user", "content": prompt},
                        ],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    choices = data.get("choices") or []
                    if choices:
                        content = (choices[0].get("message") or {}).get("content", "").strip()
                        if content:
                            return {
                                "used_external_llm": True,
                                "provider": f"openai:{settings.OPENAI_MODEL}",
                                "content": content,
                            }
        except Exception:
            return {
                "used_external_llm": False,
                "provider": "retrieval_only",
                "content": None,
                "notice": "OpenAI-compatible endpoint unreachable. Providing retrieval-only synthesis.",
            }

    return {"used_external_llm": False, "provider": "retrieval_only", "content": None}
