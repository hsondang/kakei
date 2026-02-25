import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.account_snapshot import AccountSnapshot
from app.schemas.account_snapshot import (
    AccountInfo,
    AccountSnapshotCreate,
    AccountSnapshotResponse,
    AccountSnapshotUpdate,
)

router = APIRouter(prefix="/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountInfo])
def list_accounts(
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> list[AccountInfo]:
    """Return the latest snapshot for each distinct account."""
    latest_ts_subq = (
        select(
            AccountSnapshot.account_name,
            func.max(AccountSnapshot.timestamp).label("max_ts"),
        )
        .group_by(AccountSnapshot.account_name)
        .subquery()
    )
    rows = db.execute(
        select(AccountSnapshot)
        .join(
            latest_ts_subq,
            (AccountSnapshot.account_name == latest_ts_subq.c.account_name)
            & (AccountSnapshot.timestamp == latest_ts_subq.c.max_ts),
        )
        .order_by(AccountSnapshot.account_name)
    ).scalars().all()

    return [
        AccountInfo(
            account_name=r.account_name,
            account_number=r.account_number,
            account_type=r.account_type,
            latest_balance=r.balance,
            currency=r.currency,
            last_updated=r.timestamp,
        )
        for r in rows
    ]


@router.get("/snapshots", response_model=list[AccountSnapshotResponse])
def list_snapshots(
    account_name: Optional[str] = None,
    account_type: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> list[AccountSnapshot]:
    q = select(AccountSnapshot)
    if account_name:
        q = q.where(AccountSnapshot.account_name.ilike(f"%{account_name}%"))
    if account_type:
        q = q.where(AccountSnapshot.account_type == account_type)
    if start_date:
        q = q.where(AccountSnapshot.timestamp >= start_date)
    if end_date:
        q = q.where(AccountSnapshot.timestamp <= end_date)
    q = q.order_by(desc(AccountSnapshot.timestamp)).limit(limit).offset(offset)
    return db.execute(q).scalars().all()


@router.post("/snapshots", response_model=AccountSnapshotResponse, status_code=201)
def create_snapshot(
    data: AccountSnapshotCreate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> AccountSnapshot:
    snapshot = AccountSnapshot(**data.model_dump())
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)
    return snapshot


@router.get("/snapshots/{snapshot_id}", response_model=AccountSnapshotResponse)
def get_snapshot(
    snapshot_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> AccountSnapshot:
    snapshot = db.get(AccountSnapshot, snapshot_id)
    if not snapshot:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    return snapshot


@router.put("/snapshots/{snapshot_id}", response_model=AccountSnapshotResponse)
def update_snapshot(
    snapshot_id: uuid.UUID,
    data: AccountSnapshotUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> AccountSnapshot:
    snapshot = db.get(AccountSnapshot, snapshot_id)
    if not snapshot:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(snapshot, field, value)
    db.commit()
    db.refresh(snapshot)
    return snapshot


@router.delete("/snapshots/{snapshot_id}", status_code=204)
def delete_snapshot(
    snapshot_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> None:
    snapshot = db.get(AccountSnapshot, snapshot_id)
    if not snapshot:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    db.delete(snapshot)
    db.commit()
