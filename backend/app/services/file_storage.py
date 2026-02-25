import uuid
from pathlib import Path

from fastapi import UploadFile

from app.config import settings


def get_upload_dir() -> Path:
    path = Path(settings.upload_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


async def save_upload(file: UploadFile) -> str:
    """Save uploaded file to the uploads directory. Returns the absolute file path."""
    upload_dir = get_upload_dir()

    # Preserve extension, generate unique filename
    original = file.filename or "upload"
    ext = Path(original).suffix.lower() or ".jpg"
    filename = f"{uuid.uuid4()}{ext}"
    file_path = upload_dir / filename

    content = await file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise ValueError(f"File exceeds {settings.max_upload_size_mb} MB limit")

    file_path.write_bytes(content)
    return str(file_path)


def delete_file(file_path: str) -> bool:
    """Delete a file. Returns True if deleted, False if not found."""
    try:
        path = Path(file_path)
        if path.exists():
            path.unlink()
            return True
        return False
    except Exception:
        return False
