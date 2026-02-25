from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.account_snapshot import AccountSnapshot
from app.models.transaction import Transaction
from app.schemas.dashboard import (
    AccountSummary,
    BalanceDataPoint,
    BalanceHistoryResponse,
    BalanceSeries,
    DashboardSummaryResponse,
    IncomeExpenseResponse,
    MonthlyData,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

_MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_summary(
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> DashboardSummaryResponse:
    now = datetime.now(timezone.utc)
    year_start = datetime(now.year, 1, 1, tzinfo=timezone.utc)

    # Latest snapshot per account via subquery
    latest_ts_subq = (
        select(
            AccountSnapshot.account_name,
            func.max(AccountSnapshot.timestamp).label("max_ts"),
        )
        .group_by(AccountSnapshot.account_name)
        .subquery()
    )
    latest_snapshots = db.execute(
        select(AccountSnapshot).join(
            latest_ts_subq,
            (AccountSnapshot.account_name == latest_ts_subq.c.account_name)
            & (AccountSnapshot.timestamp == latest_ts_subq.c.max_ts),
        )
    ).scalars().all()

    total_balance = sum((s.balance for s in latest_snapshots), Decimal(0))
    accounts = [
        AccountSummary(
            account_name=s.account_name,
            balance=s.balance,
            currency=s.currency,
        )
        for s in latest_snapshots
    ]

    # YTD income and expense using FILTER clause (PostgreSQL)
    ytd = db.execute(
        select(
            func.coalesce(
                func.sum(Transaction.amount).filter(Transaction.amount > 0),
                Decimal(0),
            ).label("income"),
            func.coalesce(
                func.sum(Transaction.amount).filter(Transaction.amount < 0),
                Decimal(0),
            ).label("expense"),
        ).where(
            Transaction.timestamp >= year_start,
            Transaction.deleted_at.is_(None),
        )
    ).first()

    ytd_income = ytd.income if ytd and ytd.income else Decimal(0)
    ytd_expense = ytd.expense if ytd and ytd.expense else Decimal(0)

    return DashboardSummaryResponse(
        total_balance=total_balance,
        accounts=accounts,
        ytd_income=ytd_income,
        ytd_expense=ytd_expense,
        ytd_net=ytd_income + ytd_expense,
        as_of=now,
    )


@router.get("/balance-history", response_model=BalanceHistoryResponse)
def get_balance_history(
    account_name: Optional[str] = None,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> BalanceHistoryResponse:
    q = select(AccountSnapshot).order_by(
        AccountSnapshot.account_name,
        AccountSnapshot.timestamp,
    )
    if account_name:
        q = q.where(AccountSnapshot.account_name.ilike(f"%{account_name}%"))
    snapshots = db.execute(q).scalars().all()

    # Group by account name
    accounts: dict[str, dict] = {}
    for s in snapshots:
        key = s.account_name
        if key not in accounts:
            accounts[key] = {
                "account_name": s.account_name,
                "account_number": s.account_number,
                "currency": s.currency,
                "data": [],
            }
        accounts[key]["data"].append(
            BalanceDataPoint(
                date=s.timestamp.date().isoformat(),
                balance=s.balance,
            )
        )

    series = [
        BalanceSeries(
            account_name=v["account_name"],
            account_number=v["account_number"],
            currency=v["currency"],
            data=v["data"],
        )
        for v in accounts.values()
    ]
    return BalanceHistoryResponse(series=series)


@router.get("/income-expense", response_model=IncomeExpenseResponse)
def get_income_expense(
    year: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> IncomeExpenseResponse:
    if year is None:
        year = datetime.now().year

    rows = db.execute(
        select(
            func.extract("month", Transaction.timestamp).label("month"),
            func.coalesce(
                func.sum(Transaction.amount).filter(Transaction.amount > 0),
                Decimal(0),
            ).label("income"),
            func.coalesce(
                func.sum(func.abs(Transaction.amount)).filter(Transaction.amount < 0),
                Decimal(0),
            ).label("expense"),
        )
        .where(
            func.extract("year", Transaction.timestamp) == year,
            Transaction.deleted_at.is_(None),
        )
        .group_by(func.extract("month", Transaction.timestamp))
        .order_by(func.extract("month", Transaction.timestamp))
    ).all()

    monthly_map = {int(r.month): r for r in rows}
    monthly = [
        MonthlyData(
            month=m,
            month_name=_MONTH_NAMES[m - 1],
            income=monthly_map[m].income if m in monthly_map else Decimal(0),
            expense=monthly_map[m].expense if m in monthly_map else Decimal(0),
        )
        for m in range(1, 13)
    ]
    return IncomeExpenseResponse(year=year, monthly=monthly)


@router.get("/recent-transactions")
def get_recent_transactions(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
) -> list[dict]:
    transactions = db.execute(
        select(Transaction)
        .where(Transaction.deleted_at.is_(None))
        .order_by(desc(Transaction.timestamp))
        .limit(limit)
    ).scalars().all()

    return [
        {
            "transaction_id": str(t.transaction_id),
            "timestamp": t.timestamp.isoformat(),
            "amount": str(t.amount),
            "currency": t.currency,
            "account_number": t.account_number,
            "description": t.description,
            "category": t.category,
            "status": t.status.value,
        }
        for t in transactions
    ]
