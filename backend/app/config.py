"""
PathoCell AI - Application Configuration
Reads environment variables with solid production defaults.
"""

import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "PathoCell AI"
    VERSION: str = "2.0-mvp"
    API_HOST: str = "127.0.0.1"
    API_PORT: int = 8000
    FRONTEND_PORT: int = 5173
    DEBUG: bool = True

    # ML parameters
    DEVICE: str = "auto"
    MODEL_PATH: str = "ml/weights/model.pt"
    CLASSES_PATH: str = "ml/weights/classes.json"
    BATCH_SIZE: int = 64
    TILE_SIZE: int = 256
    MAX_PREVIEW_TILES: int = 500
    UNCERTAINTY_THRESHOLD: float = 0.60

    # Storage paths
    STORAGE_DIR: str = "storage"
    UPLOAD_DIR: str = "storage/uploads"
    CACHE_DIR: str = "storage/cache"
    DZI_DIR: str = "storage/dzi"
    REPORT_DIR: str = "storage/reports"
    DATABASE_URL: str = "sqlite:///./storage/pathocell.db"

    # Security
    JWT_SECRET_KEY: str = "pathocell-super-secret-key-change-in-production-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # Doctor Persona
    DEFAULT_DOCTOR_NAME: str = "Dr. Sanket Kumar Tiwari"
    DEFAULT_DOCTOR_INITIALS: str = "SKT"

    class Config:
        env_file = ".env"
        extra = "allow"


settings = Settings()

# Ensure directories exist
for path in [settings.STORAGE_DIR, settings.UPLOAD_DIR, settings.CACHE_DIR, settings.DZI_DIR, settings.REPORT_DIR]:
    os.makedirs(path, exist_ok=True)
