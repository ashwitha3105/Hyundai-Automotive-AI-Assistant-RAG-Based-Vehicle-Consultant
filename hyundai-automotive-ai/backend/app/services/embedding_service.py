from typing import List

from sentence_transformers import SentenceTransformer

from app.core.config import get_settings
from app.core.logging import logger

_model_instance: SentenceTransformer | None = None


def get_embedding_model() -> SentenceTransformer:
    global _model_instance
    if _model_instance is None:
        settings = get_settings()
        logger.info("Loading SentenceTransformer model: %s", settings.EMBEDDING_MODEL_NAME)
        _model_instance = SentenceTransformer(settings.EMBEDDING_MODEL_NAME)
    return _model_instance


def embed_texts(texts: List[str]) -> List[List[float]]:
    if not texts:
        return []
    model = get_embedding_model()
    vectors = model.encode(texts, normalize_embeddings=True)
    return [vec.tolist() for vec in vectors]


def embed_query(query: str) -> List[float]:
    return embed_texts([query])[0]
