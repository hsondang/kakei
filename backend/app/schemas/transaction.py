import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.enums import TransactionStatus


class TransactionCreate(BaseModel):
    amount: Decimal
    account_number: str
    reference_account_number: str | None = None
    timestamp: datetime
    description: str
    category: str | None = None
    status: TransactionStatus = TransactionStatus.completed
    reference_transaction_id: uuid.UUID | None = None
    receipt_id: uuid.UUID | None = None
    currency: str = "USD"
    tags: list[str] | None = None
    notes: str | None = None


class TransactionUpdate(BaseModel):
    amount: Decimal | None = None
    account_number: str | None = None
    reference_account_number: str | None = None
    timestamp: datetime | None = None
    description: str | None = None
    category: str | None = None
    status: TransactionStatus | None = None
    reference_transaction_id: uuid.UUID | None = None
    receipt_id: uuid.UUID | None = None
    currency: str | None = None
    tags: list[str] | None = None
    notes: str | None = None


class TransactionResponse(BaseModel):
    transaction_id: uuid.UUID
    amount: Decimal
    account_number: str
    reference_account_number: str | None
    timestamp: datetime
    description: str
    category: str | None
    status: TransactionStatus
    reference_transaction_id: uuid.UUID | None
    receipt_id: uuid.UUID | None
    currency: str
    tags: list[str] | None
    notes: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
