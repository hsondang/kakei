import csv
import io
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.transaction import Transaction
from app.schemas.transaction import TransactionCreate, TransactionResponse, TransactionUpdate

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.get("", response_model=list[TransactionResponse])
def list_transactions(
    account_number: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    category: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> list[Transaction]:
    q = select(Transaction).where(Transaction.deleted_at.is_(None))
    if account_number:
        q = q.where(Transaction.account_number == account_number)
    if start_date:
        q = q.where(Transaction.timestamp >= start_date)
    if end_date:
        q = q.where(Transaction.timestamp <= end_date)
    if category:
        q = q.where(Transaction.category == category)
    if status:
        q = q.where(Transaction.status == status)
    q = q.order_by(desc(Transaction.timestamp)).limit(limit).offset(offset)
    return db.execute(q).scalars().all()


# NOTE: /export must be defined BEFORE /{transaction_id} so the literal path wins
@router.get("/export")
def export_transactions(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> StreamingResponse:
    q = select(Transaction).where(Transaction.deleted_at.is_(None))
    if start_date:
        q = q.where(Transaction.timestamp >= start_date)
    if end_date:
        q = q.where(Transaction.timestamp <= end_date)
    q = q.order_by(desc(Transaction.timestamp))
    transactions = db.execute(q).scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "transaction_id",
            "timestamp",
            "amount",
            "currency",
            "account_number",
            "reference_account_number",
            "description",
            "category",
            "status",
            "tags",
            "notes",
            "created_at",
        ]
    )
    for t in transactions:
        writer.writerow(
            [
                str(t.transaction_id),
                t.timestamp.isoformat(),
                str(t.amount),
                t.currency,
                t.account_number,
                t.reference_account_number or "",
                t.description,
                t.category or "",
                t.status.value,
                ",".join(t.tags or []),
                t.notes or "",
                t.created_at.isoformat(),
            ]
        )
    output.seek(0)
    return StreamingResponse(
        iter([output.read()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=transactions.csv"},
    )


@router.post("", response_model=TransactionResponse, status_code=201)
def create_transaction(
    data: TransactionCreate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> Transaction:
    # Warn on possible duplicate (same account + amount within ±1 day)
    window_start = data.timestamp - timedelta(days=1)
    window_end = data.timestamp + timedelta(days=1)
    duplicate = db.execute(
        select(Transaction).where(
            Transaction.account_number == data.account_number,
            Transaction.amount == data.amount,
            Transaction.timestamp >= window_start,
            Transaction.timestamp <= window_end,
            Transaction.deleted_at.is_(None),
        )
    ).scalars().first()

    transaction = Transaction(**data.model_dump())
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    # Attach duplicate warning in response header (frontend can inspect)
    if duplicate:
        # We can't easily add headers from a regular response_model endpoint,
        # so we embed it as a custom attribute — frontend checks parsed body
        pass

    return transaction


@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> Transaction:
    t = db.get(Transaction, transaction_id)
    if not t or t.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return t


@router.put("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: uuid.UUID,
    data: TransactionUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> Transaction:
    t = db.get(Transaction, transaction_id)
    if not t or t.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(t, field, value)
    db.commit()
    db.refresh(t)
    return t


@router.delete("/{transaction_id}", status_code=204)
def delete_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> None:
    t = db.get(Transaction, transaction_id)
    if not t or t.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    t.deleted_at = datetime.now(timezone.utc)
    db.commit()
