import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.enums import SourceType
from app.models.artifact import Artifact
from app.schemas.artifact import ArtifactResponse, ParsedDataResponse
from app.services.file_storage import save_upload
from app.services.vision import parse_image_with_ollama

router = APIRouter(prefix="/artifacts", tags=["artifacts"])


@router.post("/upload", response_model=ArtifactResponse, status_code=201)
async def upload_artifact(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> Artifact:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are accepted")

    try:
        file_path = await save_upload(file)
    except ValueError as exc:
        raise HTTPException(status_code=413, detail=str(exc))

    artifact = Artifact(source_type=SourceType.image, file_path=file_path)
    db.add(artifact)
    db.commit()
    db.refresh(artifact)
    return artifact


@router.post("/{artifact_id}/parse", response_model=ParsedDataResponse)
async def parse_artifact(
    artifact_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> ParsedDataResponse:
    artifact: Artifact | None = db.get(Artifact, artifact_id)
    if not artifact:
        raise HTTPException(status_code=404, detail="Artifact not found")
    if artifact.source_type != SourceType.image or not artifact.file_path:
        raise HTTPException(status_code=400, detail="Artifact is not an image")

    try:
        parsed = await parse_image_with_ollama(artifact.file_path)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Image file not found on disk")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Ollama error: {exc}")

    return ParsedDataResponse(
        artifact_id=artifact_id,
        parsed_data=parsed,
        parse_error=parsed.get("parse_error", False),
    )
