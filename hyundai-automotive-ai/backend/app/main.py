from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import auth, chat, comparisons, documents, recommendations, users, vehicles
from app.core.config import get_settings
from app.core.logging import logger
from app.database.init_db import init_db

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing database tables and vector storage directories...")
    init_db()
    yield


app = FastAPI(
    title="Hyundai Automotive AI Assistant API",
    description="RAG-powered automotive intelligence API for Hyundai brochure indexing, comparisons, and recommendations.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(vehicles.router)
app.include_router(comparisons.router)
app.include_router(recommendations.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "hyundai-automotive-ai",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
