from pathlib import Path
from pydantic import ConfigDict
from pydantic_settings import BaseSettings

# Project root: backend/app/config.py → backend/app/ → backend/ → kakei/
_ROOT = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql://kakei:kakei@localhost:5432/kakei"

    # Auth
    secret_key: str = "change-me"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 10080  # 7 days
    app_password_hash: str = ""

    # Ollama
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen3-vl:4b"
    ollama_timeout_seconds: int = 120

    # Storage — default to project root uploads/
    upload_dir: str = str(_ROOT / "uploads")
    max_upload_size_mb: int = 10

    model_config = ConfigDict(env_file=str(_ROOT / ".env"), env_file_encoding="utf-8")


settings = Settings()
