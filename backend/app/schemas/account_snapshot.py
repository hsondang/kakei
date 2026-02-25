import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.enums import AccountType


class AccountSnapshotCreate(BaseModel):
    account_name: str
    account_number: str
    account_type: AccountType
    balance: Decimal
    currency: str = "USD"
    timestamp: datetime
    artifact_id: uuid.UUID | None = None
    notes: str | None = None


class AccountSnapshotUpdate(BaseModel):
    account_name: str | None = None
    account_number: str | None = None
    account_type: AccountType | None = None
    balance: Decimal | None = None
    currency: str | None = None
    timestamp: datetime | None = None
    artifact_id: uuid.UUID | None = None
    notes: str | None = None


class AccountSnapshotResponse(BaseModel):
    snapshot_id: uuid.UUID
    account_name: str
    account_number: str
    account_type: AccountType
    balance: Decimal
    currency: str
    timestamp: datetime
    artifact_id: uuid.UUID | None
    notes: str | None

    model_config = {"from_attributes": True}


class AccountInfo(BaseModel):
    account_name: str
    account_number: str
    account_type: AccountType
    latest_balance: Decimal | None
    currency: str
    last_updated: datetime | None
