import enum


class SourceType(str, enum.Enum):
    image = "image"
    form = "form"


class AccountType(str, enum.Enum):
    checking = "checking"
    saving = "saving"
    investment = "investment"


class TransactionStatus(str, enum.Enum):
    completed = "completed"
    pending = "pending"
