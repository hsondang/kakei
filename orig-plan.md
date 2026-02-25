# Kakei – Personal Finance Tracker: Implementation Plan

## Context
**kakei** (家計, Japanese: "household finances") is a single-user personal finance web app.
The user cannot link directly to bank accounts, so they update data manually via:
1. Submitting a form
2. Uploading a bank screenshot → parsed locally by an Ollama vision model → pre-fills the form → user confirms and saves

Two core data concepts:
- **Account snapshots** – point-in-time balance records per account
- **Transactions** – individual financial movements (debits/credits)

---

## Tech Stack

| Layer | Choice |
|---|---|
| Backend | Python 3.14 + FastAPI |
| Frontend | React 18 + TypeScript + Vite |
| ORM | SQLAlchemy 2.0 + Alembic |
| Database | PostgreSQL 16 (via Docker Compose) |
| Image storage | Local filesystem (`uploads/` dir) |
| Vision AI | Ollama – `qwen3-vl:4b` |
| Auth | Single-user JWT (bcrypt password hash in `.env`, 7-day tokens) |
| Charts | Recharts |
| Forms | react-hook-form + zod |
| State | Zustand (auth token) |
| Styling | Tailwind CSS |

**Note:** Claude Vision requires paid Anthropic API credits. `qwen3-vl:4b` via Ollama is free, fully local, and performs well for bank screenshots. `moondream` (~900 MB) is the lighter fallback.

---

## Project Structure

```
kakei/
├── .env                        # All secrets (gitignored)
├── docker-compose.yml          # PostgreSQL 16
├── uploads/                    # Runtime image storage (gitignored)
│
├── backend/
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/versions/
│   │   └── 0001_initial_schema.py
│   └── app/
│       ├── main.py             # FastAPI factory, CORS, lifespan
│       ├── config.py           # pydantic-settings reads .env
│       ├── database.py         # SQLAlchemy engine + session
│       ├── auth.py             # JWT create/decode, bcrypt verify, rate limit
│       ├── dependencies.py     # Depends() helpers: get_db, get_current_user
│       ├── enums.py            # Shared enums used by models + schemas
│       ├── models/
│       │   ├── base.py
│       │   ├── artifact.py
│       │   ├── account_snapshot.py
│       │   └── transaction.py
│       ├── schemas/
│       │   ├── auth.py         # LoginRequest, TokenResponse
│       │   ├── artifact.py
│       │   ├── account_snapshot.py
│       │   ├── transaction.py
│       │   └── dashboard.py
│       ├── routers/
│       │   ├── auth.py
│       │   ├── artifacts.py
│       │   ├── accounts.py
│       │   ├── transactions.py
│       │   └── dashboard.py
│       └── services/
│           ├── vision.py       # Ollama integration
│           └── file_storage.py # save/delete files in uploads/
│
└── frontend/
    ├── package.json
    ├── vite.config.ts          # /api proxy to localhost:8000
    └── src/
        ├── App.tsx             # Router + ProtectedRoute
        ├── types.ts            # Shared TypeScript interfaces
        ├── api/
        │   ├── client.ts       # Axios + JWT interceptor + 401 auto-logout
        │   ├── auth.ts
        │   ├── transactions.ts
        │   ├── accounts.ts
        │   ├── artifacts.ts
        │   └── dashboard.ts
        ├── store/authStore.ts   # Zustand: token persisted in localStorage
        ├── components/
        │   ├── layout/          # AppShell, Sidebar
        │   ├── forms/           # TransactionForm, AccountSnapshotForm
        │   ├── charts/          # BalanceLineChart, IncomeExpenseBarChart
        │   ├── tables/          # RecentTransactionsTable
        │   ├── upload/          # ScreenshotUploader, ParsedPreview
        │   └── common/          # ProtectedRoute, LoadingSpinner, Modal
        └── pages/
            ├── Login.tsx
            ├── Dashboard.tsx
            ├── Transactions.tsx
            └── Accounts.tsx
```

---

## Database Schema

### `artifacts`
| Column | Type | Notes |
|---|---|---|
| artifact_id | UUID PK | gen_random_uuid() |
| source_type | ENUM('image','form') | |
| file_path | VARCHAR | nullable; set for images |
| created_at | TIMESTAMPTZ | server default now() |

### `account_snapshots`
| Column | Type | Notes |
|---|---|---|
| snapshot_id | UUID PK | |
| account_name | VARCHAR | e.g. "Chase Checking" |
| account_number | VARCHAR | can be masked (last 4 digits) |
| account_type | ENUM('checking','saving','investment') | |
| balance | NUMERIC(15,2) | **required** – not in original spec but essential |
| currency | VARCHAR(3) | default 'USD' |
| timestamp | TIMESTAMPTZ | when balance was observed |
| artifact_id | UUID FK → artifacts | nullable |
| notes | TEXT | nullable |

### `transactions`
| Column | Type | Notes |
|---|---|---|
| transaction_id | UUID PK | |
| amount | NUMERIC(15,2) | positive = credit, negative = debit |
| account_number | VARCHAR | source account |
| reference_account_number | VARCHAR | counterparty; nullable |
| timestamp | TIMESTAMPTZ | when transaction occurred |
| description | TEXT | |
| category | VARCHAR | nullable; recommended for dashboard grouping |
| status | ENUM('completed','pending') | |
| reference_transaction_id | UUID FK → transactions | nullable; self-referential |
| receipt_id | UUID FK → artifacts | nullable |
| currency | VARCHAR(3) | default 'USD' |
| tags | TEXT[] | PostgreSQL array; e.g. ['tax-deductible'] |
| notes | TEXT | nullable |
| deleted_at | TIMESTAMPTZ | nullable; soft delete |
| created_at | TIMESTAMPTZ | |

**Indexes:** `timestamp`, `account_number`, `deleted_at` on transactions; `account_name`, `timestamp` on account_snapshots.

---

## API Endpoints

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/login` | Submit password → JWT. Simple in-memory rate limit (5 attempts / 5 min). |

### Artifacts
| Method | Path | Description |
|---|---|---|
| POST | `/api/artifacts/upload` | multipart upload → save to `uploads/`, return `artifact_id` |
| POST | `/api/artifacts/{id}/parse` | send stored image to Ollama → return extracted fields (does NOT auto-save) |

### Transactions
| Method | Path | Description |
|---|---|---|
| GET | `/api/transactions` | list; query: `account_number`, `start_date`, `end_date`, `category`, `status`, `limit`, `offset` |
| POST | `/api/transactions` | create |
| GET | `/api/transactions/{id}` | get single |
| PUT | `/api/transactions/{id}` | update |
| DELETE | `/api/transactions/{id}` | soft delete (sets `deleted_at`) |
| GET | `/api/transactions/export` | stream CSV; query: `start_date`, `end_date` |

### Account Snapshots
| Method | Path | Description |
|---|---|---|
| GET | `/api/accounts/snapshots` | list; query: `account_name`, `account_type`, `start_date`, `end_date` |
| POST | `/api/accounts/snapshots` | create |
| GET | `/api/accounts/snapshots/{id}` | get single |
| PUT | `/api/accounts/snapshots/{id}` | update |
| DELETE | `/api/accounts/snapshots/{id}` | delete |
| GET | `/api/accounts` | distinct account names/numbers (for dropdowns) |

### Dashboard
| Method | Path | Description |
|---|---|---|
| GET | `/api/dashboard/summary` | total balance, YTD income/expense/net |
| GET | `/api/dashboard/balance-history` | time-series per account for line chart |
| GET | `/api/dashboard/income-expense` | monthly income vs expense for bar chart; query: `year` |
| GET | `/api/dashboard/recent-transactions` | last N transactions; query: `limit` (default 10) |

### Health
| Method | Path | Description |
|---|---|---|
| GET | `/api/health/ollama` | checks Ollama is reachable; frontend shows warning if not |

---

## Ollama Vision Integration

**Flow:**
1. User drops image → `POST /api/artifacts/upload` → file saved → `artifact_id` returned
2. User clicks "Parse with AI" → `POST /api/artifacts/{id}/parse`
3. Backend reads file, base64-encodes it, POSTs to `http://localhost:11434/api/generate`
4. Response JSON extracted (with fallback regex strategies for markdown code fences)
5. Frontend receives extracted fields, pre-fills form
6. User reviews/corrects → submits form → transaction or snapshot saved with `receipt_id = artifact_id`

**JSON parsing fallback chain:** direct parse → extract from ```json``` block → find outermost `{...}` → return `parse_error: true` with `raw_response` for manual review.

---

## Authentication

Single user; no users table.
- Password hash in `.env` as `APP_PASSWORD_HASH` (bcrypt)
- `POST /api/auth/login` verifies password → returns 7-day JWT
- All routes require `Authorization: Bearer <token>`
- Frontend stores token in `localStorage`; 401 → clear token → redirect to `/login`

Generate password hash:
```bash
python -c "import bcrypt; print(bcrypt.hashpw(b'yourpassword', bcrypt.gensalt()).decode())"
```

---

## Running the Stack

```bash
# 1. Start database
docker compose up -d

# 2. Start Ollama (separate terminal)
ollama serve && ollama pull qwen3-vl:4b

# 3. Run migrations (from backend/ with .venv activated)
alembic upgrade head

# 4. Start backend
uvicorn app.main:app --reload --port 8000

# 5. Start frontend
cd frontend && npm run dev
```

---

## Recommended Additions (included)

1. `balance` field on `account_snapshots` – essential for balance history
2. `category` on transactions – enables dashboard breakdown
3. Soft delete on transactions (`deleted_at`)
4. CSV export via `StreamingResponse`
5. Ollama health check endpoint
6. Duplicate transaction detection (warn, don't block)
