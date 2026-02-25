# Frontend Architecture

## Diagram 1 — Component Hierarchy

Shows the React component tree, routing structure, and which sub-components each page uses.

```mermaid
flowchart TD
    APP["App.tsx<br/>(BrowserRouter + Routes)"]

    APP -->|"/login"| LOGIN["Login.tsx<br/>──────────────<br/>Password field<br/>Submit → POST /auth/login<br/>Error display"]
    APP --> PROTECTED["ProtectedRoute<br/>──────────────<br/>Reads token from Zustand<br/>Redirects to /login if missing"]
    PROTECTED --> APPSHELL["AppShell<br/>(layout wrapper)"]

    subgraph Layout["Layout (always visible when authenticated)"]
        APPSHELL --> SIDEBAR["Sidebar<br/>──────────────<br/>Nav links:<br/>/ · /transactions · /accounts<br/>Active link highlight"]
        APPSHELL --> HEADER["Header<br/>──────────────<br/>Page title<br/>Logout button"]
        APPSHELL --> OUTLET["&lt;Outlet /&gt;<br/>(page content)"]
    end

    OUTLET -->|"/"| DASH["Dashboard.tsx"]
    OUTLET -->|"/transactions"| TXN["Transactions.tsx"]
    OUTLET -->|"/accounts"| ACC["Accounts.tsx"]

    subgraph DashComponents["Dashboard Components"]
        DASH --> CARDS["SummaryCard × 4<br/>──────────────<br/>Total Balance<br/>Income YTD<br/>Expenses YTD<br/>Net YTD"]
        DASH --> LINE["BalanceLineChart<br/>(Recharts LineChart)<br/>──────────────<br/>One line per account<br/>X = date · Y = balance"]
        DASH --> BAR["IncomeExpenseBarChart<br/>(Recharts BarChart)<br/>──────────────<br/>Grouped bars per month<br/>Year picker"]
        DASH --> RECENT["RecentTransactionsTable<br/>──────────────<br/>Last 10 transactions<br/>Date · Account · Description<br/>Amount · Status"]
    end

    subgraph TxnComponents["Transactions Components"]
        TXN --> FILTERS["Filter Bar<br/>──────────────<br/>Account number (text)<br/>Category (select)<br/>Status (select)<br/>Start / End date<br/>Clear all button"]
        TXN --> TXNTABLE["Transactions Table<br/>──────────────<br/>Date · Account · Description<br/>Category · Amount · Status<br/>Delete button (soft-delete)"]
        TXN --> TXNMODAL["Modal: Add Transaction"]
        TXNMODAL --> TABS1["Tab Switcher<br/>Manual Entry | Upload Screenshot"]
        TABS1 -->|"screenshot tab"| UPLOADER1["ScreenshotUploader<br/>──────────────<br/>react-dropzone<br/>POST /artifacts/upload<br/>POST /artifacts/{id}/parse<br/>Show thumbnail + confidence"]
        TABS1 -->|"manual tab (after parse)"| PREVIEW1["ParsedPreview<br/>──────────────<br/>Shows extracted fields<br/>& confidence score"]
        TABS1 -->|"manual tab"| TXNFORM["TransactionForm<br/>──────────────<br/>react-hook-form + zod<br/>Amount · Description · Date<br/>Account · Category · Status<br/>Currency · Notes"]
    end

    subgraph AccComponents["Accounts Components"]
        ACC --> ACCGRID["Account Cards Grid<br/>──────────────<br/>Latest balance per account<br/>Account name · number · type<br/>Last updated date<br/>Click to expand history"]
        ACC --> SNAPHISTORY["Snapshot History Panel<br/>──────────────<br/>Expands below selected card<br/>List of balance snapshots<br/>Date · Balance · Delete"]
        ACC --> ACCMODAL["Modal: Add Snapshot"]
        ACCMODAL --> TABS2["Tab Switcher<br/>Manual Entry | Upload Screenshot"]
        TABS2 -->|"screenshot tab"| UPLOADER2["ScreenshotUploader"]
        TABS2 -->|"manual tab (after parse)"| PREVIEW2["ParsedPreview"]
        TABS2 -->|"manual tab"| SNAPFORM["AccountSnapshotForm<br/>──────────────<br/>react-hook-form + zod<br/>Account name · number · type<br/>Balance · Currency · Date"]
    end
```

---

## Diagram 2 — State & Data Flow

Shows how state is managed, how data moves between the API layer and React components, and where Zustand fits.

```mermaid
flowchart LR
    subgraph Persistence["Persistence"]
        LS["localStorage<br/>(kakei_token)"]
    end

    subgraph GlobalState["Global State"]
        ZUSTAND["Zustand<br/>authStore.ts<br/>──────────────<br/>token: string | null<br/>setToken()<br/>clearToken()"]
    end

    subgraph APILayer["API Layer  (src/api/)"]
        AXIOS["Axios Instance<br/>client.ts<br/>──────────────<br/>baseURL: /api<br/>─ Request interceptor:<br/>  inject Bearer token<br/>─ Response interceptor:<br/>  401 → clearToken + redirect"]
        AUTH_API["auth.ts<br/>login()"]
        TXN_API["transactions.ts<br/>listTransactions()<br/>createTransaction()<br/>deleteTransaction()<br/>exportTransactionsUrl()"]
        ACC_API["accounts.ts<br/>listAccounts()<br/>listSnapshots()<br/>createSnapshot()<br/>deleteSnapshot()"]
        ART_API["artifacts.ts<br/>uploadArtifact()<br/>parseArtifact()"]
        DASH_API["dashboard.ts<br/>getSummary()<br/>getBalanceHistory()<br/>getIncomeExpense()<br/>getRecentTransactions()"]
    end

    subgraph LocalState["Local State  (React useState)"]
        PAGE_STATE["Per-page data<br/>──────────────<br/>transactions[]<br/>accounts[]<br/>snapshots[]<br/>summary<br/>balanceHistory<br/>incomeExpense<br/>recent[]"]
        UI_STATE["UI state<br/>──────────────<br/>loading / submitting<br/>showModal<br/>modalTab<br/>filters<br/>selectedAccount"]
        PARSE_STATE["Parse state<br/>──────────────<br/>parsedResult<br/>uploadedArtifactId"]
    end

    subgraph FormState["Form State"]
        RHF["react-hook-form<br/>──────────────<br/>form field values<br/>dirty / touched<br/>errors"]
        ZOD["zod schemas<br/>──────────────<br/>validation rules<br/>type inference"]
    end

    %% Zustand ↔ localStorage
    ZUSTAND <-->|"read/write on init<br/>& every mutation"| LS

    %% Zustand → Axios
    ZUSTAND -->|"token injected<br/>into every request"| AXIOS

    %% Axios → Zustand (logout on 401)
    AXIOS -->|"401 response<br/>→ clearToken()"| ZUSTAND

    %% API modules share the Axios instance
    AXIOS --> AUTH_API
    AXIOS --> TXN_API
    AXIOS --> ACC_API
    AXIOS --> ART_API
    AXIOS --> DASH_API

    %% API → state
    AUTH_API -->|"on success → setToken()"| ZUSTAND
    TXN_API  --> PAGE_STATE
    ACC_API  --> PAGE_STATE
    ART_API  --> PARSE_STATE
    DASH_API --> PAGE_STATE

    %% Page state → form defaults
    PARSE_STATE -->|"parsedToXxxDefaults()<br/>→ defaultValues"| RHF
    RHF <-->|"validate on change/submit"| ZOD

    %% Form submit → API
    RHF -->|"handleSubmit()<br/>→ create/update call"| TXN_API
    RHF -->|"handleSubmit()<br/>→ create call"| ACC_API
```

---

## Diagram 3 — Modal State Machine

Shows the two-tab modal flow shared by both Transactions and Accounts pages.

```mermaid
stateDiagram-v2
    [*] --> Closed

    Closed --> ManualTab : Click "Add Transaction"<br/>or "Add Snapshot"

    ManualTab --> ScreenshotTab : Click "Upload Screenshot" tab
    ScreenshotTab --> ManualTab  : Click "Manual Entry" tab

    state ScreenshotTab {
        [*]         --> Idle
        Idle        --> Uploading   : User drops / selects file
        Uploading   --> Uploaded    : POST /artifacts/upload → 200
        Uploading   --> UploadError : Network / server error
        UploadError --> Idle        : Dismiss error
        Uploaded    --> Parsing     : Click "Parse with AI"
        Parsing     --> ParseDone   : POST /artifacts/{id}/parse → 200
        Parsing     --> ParseError  : Ollama unreachable / timeout
        ParseError  --> Uploaded    : Dismiss (keep file, retry)
        ParseDone   --> [*]         : Auto-switch to Manual tab<br/>with pre-filled defaultValues
    }

    state ManualTab {
        [*]       --> EmptyForm
        EmptyForm --> FilledForm   : User types OR parsedResult applied
        FilledForm --> Submitting  : Click Submit (zod validation passes)
        EmptyForm  --> Submitting  : (blocked — zod validation fails, stays in FilledForm)
        Submitting --> Success     : POST → 201 Created
        Submitting --> SubmitError : Network / server error
        SubmitError --> FilledForm : Show error, allow retry
        Success    --> [*]         : Close modal, refresh list
    }

    ManualTab  --> Closed : Click Cancel or ✕
    ScreenshotTab --> Closed : Click Cancel or ✕
    Closed --> [*]
```

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| Zustand for auth state | Tiny bundle; token outlives component unmounts; persisted to localStorage trivially |
| Axios interceptors for token injection & 401 | Single place to handle auth; all API modules get it for free |
| react-hook-form + zod | Minimal re-renders; schema-driven validation; easy to derive TypeScript types |
| parsedToXxxDefaults() helpers | Keeps AI output decoupled from form schema; single transformation point to fix type mismatches |
| Modal tab auto-switch after parse | Reduces clicks; user lands on manual tab with form already pre-filled |
| Per-page local state (no global store for data) | App is simple enough that prop drilling is shallow; avoids over-engineering |
