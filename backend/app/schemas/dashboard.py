from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class BalanceDataPoint(BaseModel):
    date: str
    balance: Decimal


class BalanceSeries(BaseModel):
    account_name: str
    account_number: str
    currency: str
    data: list[BalanceDataPoint]


class BalanceHistoryResponse(BaseModel):
    series: list[BalanceSeries]


class MonthlyData(BaseModel):
    month: int
    month_name: str
    income: Decimal
    expense: Decimal


class IncomeExpenseResponse(BaseModel):
    year: int
    monthly: list[MonthlyData]


class AccountSummary(BaseModel):
    account_name: str
    balance: Decimal
    currency: str


class DashboardSummaryResponse(BaseModel):
    total_balance: Decimal
    currency: str = "USD"
    accounts: list[AccountSummary]
    ytd_income: Decimal
    ytd_expense: Decimal
    ytd_net: Decimal
    as_of: datetime
