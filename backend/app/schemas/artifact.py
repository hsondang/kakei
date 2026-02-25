import uuid
from datetime import datetime

from pydantic import BaseModel

from app.enums import SourceType


class ArtifactResponse(BaseModel):
    artifact_id: uuid.UUID
    source_type: SourceType
    file_path: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class ParsedDataResponse(BaseModel):
    artifact_id: uuid.UUID
    parsed_data: dict
    parse_error: bool = False
