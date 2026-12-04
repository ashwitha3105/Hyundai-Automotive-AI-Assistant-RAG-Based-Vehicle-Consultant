import os

from app.core.config import get_settings
from app.database.database import Base, engine
# Import all models so SQLAlchemy metadata discovers every table
from app.models import chat, document, message, user  # noqa: F401


def init_db() -> None:
    settings = get_settings()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.VECTOR_DB_DIR, exist_ok=True)
    Base.metadata.create_all(bind=engine)
