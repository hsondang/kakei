"""Initial schema

Revision ID: 0001
Revises:
Create Date: 2026-02-23

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── Enum types (must be created before tables that use them) ──────────────
    source_type_enum = postgresql.ENUM(
        "image", "form", name="source_type_enum", create_type=False
    )
    account_type_enum = postgresql.ENUM(
        "checking", "saving", "investment", name="account_type_enum", create_type=False
    )
    transaction_status_enum = postgresql.ENUM(
        "completed", "pending", name="transaction_status_enum", create_type=False
    )
    source_type_enum.create(op.get_bind(), checkfirst=True)
    account_type_enum.create(op.get_bind(), checkfirst=True)
    transaction_status_enum.create(op.get_bind(), checkfirst=True)

    # ── artifacts ─────────────────────────────────────────────────────────────
    op.create_table(
        "artifacts",
        sa.Column(
            "artifact_id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "source_type",
            postgresql.ENUM("image", "form", name="source_type_enum", create_type=False),
            nullable=False,
        ),
        sa.Column("file_path", sa.String(500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )

    # ── account_snapshots ─────────────────────────────────────────────────────
    op.create_table(
        "account_snapshots",
        sa.Column(
            "snapshot_id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("account_name", sa.String(200), nullable=False),
        sa.Column("account_number", sa.String(50), nullable=False),
        sa.Column(
            "account_type",
            postgresql.ENUM("checking", "saving", "investment", name="account_type_enum", create_type=False),
            nullable=False,
        ),
        sa.Column("balance", sa.Numeric(15, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False, server_default="USD"),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "artifact_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("artifacts.artifact_id"),
            nullable=True,
        ),
        sa.Column("notes", sa.Text, nullable=True),
    )
    op.create_index(
        "ix_account_snapshots_account_name", "account_snapshots", ["account_name"]
    )
    op.create_index(
        "ix_account_snapshots_timestamp", "account_snapshots", ["timestamp"]
    )

    # ── transactions (no self-ref FK yet) ─────────────────────────────────────
    op.create_table(
        "transactions",
        sa.Column(
            "transaction_id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column("amount", sa.Numeric(15, 2), nullable=False),
        sa.Column("account_number", sa.String(50), nullable=False),
        sa.Column("reference_account_number", sa.String(50), nullable=True),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("category", sa.String(100), nullable=True),
        sa.Column(
            "status",
            postgresql.ENUM("completed", "pending", name="transaction_status_enum", create_type=False),
            nullable=False,
        ),
        sa.Column(
            "reference_transaction_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
        sa.Column(
            "receipt_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("artifacts.artifact_id"),
            nullable=True,
        ),
        sa.Column("currency", sa.String(3), nullable=False, server_default="USD"),
        sa.Column("tags", postgresql.ARRAY(sa.String), nullable=True),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )

    # Add self-referential FK after table exists
    op.create_foreign_key(
        "fk_transaction_self_ref",
        "transactions",
        "transactions",
        ["reference_transaction_id"],
        ["transaction_id"],
    )

    op.create_index("ix_transactions_timestamp", "transactions", ["timestamp"])
    op.create_index("ix_transactions_account_number", "transactions", ["account_number"])
    op.create_index("ix_transactions_deleted_at", "transactions", ["deleted_at"])


def downgrade() -> None:
    op.drop_index("ix_transactions_deleted_at", "transactions")
    op.drop_index("ix_transactions_account_number", "transactions")
    op.drop_index("ix_transactions_timestamp", "transactions")
    op.drop_constraint("fk_transaction_self_ref", "transactions", type_="foreignkey")
    op.drop_table("transactions")

    op.drop_index("ix_account_snapshots_timestamp", "account_snapshots")
    op.drop_index("ix_account_snapshots_account_name", "account_snapshots")
    op.drop_table("account_snapshots")

    op.drop_table("artifacts")

    op.execute("DROP TYPE IF EXISTS transaction_status_enum")
    op.execute("DROP TYPE IF EXISTS account_type_enum")
    op.execute("DROP TYPE IF EXISTS source_type_enum")
