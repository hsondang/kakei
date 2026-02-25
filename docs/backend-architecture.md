# Backend Architecture

## Diagram 1 — Component / Deployment Overview

Shows the static topology: which processes exist, what ports they listen on, and how they connect.

```mermaid
flowchart TB
    Browser["Browser<br/>(React :5173)"]

    subgraph Backend["FastAPI Process (:8000)"]
        direction TB

        MW["JWT Auth Middleware<br/>app/auth.py<br/>──────────────────<br/>bcrypt verify<br/>PyJWT encode/decode<br/>Rate limiter (5 req / 5 min)"]

        subgraph Routers["API Routers  (prefix: /api)"]
            direction LR
            R_AUTH["auth.py<br/>POST /auth/login"]
            R_ART["artifacts.py<br/>POST /upload<br/>POST /{id}/parse"]
            R_TXN["transactions.py<br/>GET · POST · PUT · DELETE<br/>GET /export (CSV stream)"]
            R_ACC["accounts.py<br/>GET · POST · PUT · DELETE<br/>GET /accounts (list)"]
            R_DASH["dashboard.py<br/>GET /summary<br/>GET /balance-history<br/>GET /income-expense<br/>GET /recent-transactions"]
            R_HEALTH["health.py<br/>GET /ollama"]
        end

        subgraph Services["Services"]
            SVC_VIS["vision.py<br/>base64-encode image<br/>POST → Ollama<br/>JSON fallback parser"]
            SVC_FILE["file_storage.py<br/>save / delete files"]
        end

        subgraph ORM["Data Layer"]
            MODELS["SQLAlchemy Models<br/>──────────────────<br/>Artifact<br/>AccountSnapshot<br/>Transaction"]
        end
    end

    subgraph Infra["Infrastructure"]
        PG[("PostgreSQL 16<br/>:5432<br/>──────────<br/>artifacts<br/>account_snapshots<br/>transactions")]
        FS[("Local Filesystem<br/>uploads/<br/>(images)")]
        OLLAMA["Ollama Server<br/>:11434<br/>──────────<br/>qwen3-vl:4b<br/>(vision model)"]
    end

    Browser -->|"HTTP  /api/*<br/>Authorization: Bearer JWT"| MW
    MW --> R_AUTH
    MW --> R_ART
    MW --> R_TXN
    MW --> R_ACC
    MW --> R_DASH
    MW --> R_HEALTH

    R_ART --> SVC_VIS
    R_ART --> SVC_FILE
    Routers --> MODELS

    MODELS -->|"SQL  (psycopg2)"| PG
    SVC_FILE -->|"read / write"| FS
    SVC_VIS  -->|"POST /api/generate<br/>{ model, prompt, images[] }"| OLLAMA
    R_HEALTH -->|"GET  /api/tags"| OLLAMA
```

---

## Diagram 2 — Sequence: Authentication Flow

Shows how a login request travels through the system and how every subsequent protected request is validated.

```mermaid
sequenceDiagram
    actor User
    participant FE   as React Frontend
    participant Store as Zustand (authStore)
    participant API  as FastAPI (/api/auth)
    participant Auth as auth.py

    User  ->> FE  : Enter password → Submit
    FE    ->> API : POST /api/auth/login { password }
    API   ->> Auth: verify_password(plain, hash_from_env)

    alt Correct password
        Auth  -->> API  : True
        API   ->> Auth  : create_access_token(sub="kakei-user", 7 days)
        API   -->> FE   : 200 { access_token, token_type }
        FE    ->> Store : setToken(access_token)
        Store ->> Store : localStorage.setItem("kakei_token", token)
        FE    -->> User : Redirect → /dashboard
    else Wrong password (attempts ≤ 5)
        Auth  -->> API  : False
        API   -->> FE   : 401 Unauthorized
        FE    -->> User : Show "Incorrect password" error
    else Too many attempts (> 5 in 5 min)
        API   -->> FE   : 429 Too Many Requests
        FE    -->> User : Show "Too many attempts" error
    end

    Note over FE,API: Every subsequent protected request:
    FE  ->> API : GET /api/... { Authorization: Bearer <token> }
    API ->> Auth: decode_access_token(token, secret)

    alt Token valid & not expired
        Auth -->> API : payload { sub, exp }
        API  -->> FE  : 200 + data
    else Token expired or tampered
        Auth -->> API : JWTError
        API  -->> FE  : 401 Unauthorized
        FE   ->> Store: clearToken()
        Store ->> Store: localStorage.removeItem("kakei_token")
        FE   -->> User: Redirect → /login
    end
```

---

## Diagram 3 — Sequence: Screenshot Upload → AI Parse → Save

The most complex flow in the app: image upload, local AI inference, form pre-fill, and final persistence.

```mermaid
sequenceDiagram
    actor User
    participant FE     as React Frontend
    participant API    as FastAPI
    participant FS     as Filesystem (uploads/)
    participant DB     as PostgreSQL
    participant OLLAMA as Ollama (qwen3-vl:4b)

    %% --- Phase 1: Upload ---
    User  ->> FE  : Drop / select image file
    FE    ->> API : POST /api/artifacts/upload  (multipart)
    API   ->> FS  : Save file  →  uploads/<uuid>.<ext>
    API   ->> DB  : INSERT artifacts (source_type='image', file_path)
    DB    -->> API: artifact_id (UUID)
    API   -->> FE : { artifact_id, file_path }
    FE    -->> User: Show thumbnail + "Parse with AI" button

    %% --- Phase 2: Parse ---
    User  ->> FE  : Click "Parse with AI"
    FE    ->> API : POST /api/artifacts/{id}/parse
    API   ->> DB  : SELECT artifact WHERE artifact_id = id
    DB    -->> API: { file_path, ... }
    API   ->> FS  : Read image bytes
    API   ->> API : base64-encode image
    API   ->> OLLAMA: POST /api/generate<br/>{ model:"qwen3-vl:4b", prompt, images:[b64] }
    OLLAMA -->> API: { response: "...JSON string..." }
    API   ->> API : _extract_json()<br/> 1) json.loads(response)<br/> 2) extract ```json``` block<br/> 3) find outermost { ... }
    API   -->> FE : { parsed_data: { type, amount, description,<br/>               timestamp, account_number, currency, ... } }
    FE    -->> User: Switch to Manual tab, pre-fill form fields

    %% --- Phase 3: Review & Save ---
    User  ->> FE  : Correct any fields → Submit
    FE    ->> API : POST /api/transactions  (or /api/accounts/snapshots)<br/>         { ...formData, receipt_id: artifact_id }
    API   ->> DB  : Duplicate check (same account + amount ± 1 day)
    DB    -->> API: (existing record count)

    alt Duplicate found
        API -->> FE : 200 + { warning: "possible duplicate" }
    end

    API   ->> DB  : INSERT transaction / account_snapshot
    DB    -->> API: Created record
    API   -->> FE : 201 Created { transaction_id / snapshot_id }
    FE    -->> User: Close modal, refresh list
```

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Synchronous SQLAlchemy + psycopg2 | Simpler for single-user app; avoids async DB complexity |
| `/export` route defined before `/{id}` | FastAPI matches routes in order; prevents "export" being treated as a UUID |
| `use_alter=True` on self-referential FK | Allows `transactions` table to be created before its self-reference FK is added |
| Ollama instead of Claude Vision | Fully local, free, no API keys; qwen3-vl:4b performs well on M4 MacBook Air |
| Rate limiter in-memory (not Redis) | Single-user app; process restart clears it — acceptable trade-off |
| `APP_PASSWORD_HASH` in `.env` | No users table needed; avoids DB query on every auth check |
