// ── Enums ─────────────────────────────────────────────────────────────────────
export type SourceType = 'image' | 'form'
export type AccountType = 'checking' | 'saving' | 'investment'
export type TransactionStatus = 'completed' | 'pending'

// ── Artifact ──────────────────────────────────────────────────────────────────
export interface Artifact {
  artifact_id: string
  source_type: SourceType
  file_path: string | null
  created_at: string
}

export interface ParsedDataResponse {
  artifact_id: string
  parsed_data: Record<string, unknown>
  parse_error: boolean
}

// ── Account Snapshot ──────────────────────────────────────────────────────────
export interface AccountSnapshot {
  snapshot_id: string
  account_name: string
  account_number: string
  account_type: AccountType
  balance: string // Decimal serialized as string
  currency: string
  timestamp: string
  artifact_id: string | null
  notes: string | null
}

export interface AccountSnapshotCreate {
  account_name: string
  account_number: string
  account_type: AccountType
  balance: number
  currency?: string
  timestamp: string
  artifact_id?: string
  notes?: string
}

export interface AccountInfo {
  account_name: string
  account_number: string
  account_type: AccountType
  latest_balance: string | null
  currency: string
  last_updated: string | null
}

// ── Transaction ───────────────────────────────────────────────────────────────
export interface Transaction {
  transaction_id: string
  amount: string // Decimal serialized as string
  account_number: string
  reference_account_number: string | null
  timestamp: string
  description: string
  category: string | null
  status: TransactionStatus
  reference_transaction_id: string | null
  receipt_id: string | null
  currency: string
  tags: string[] | null
  notes: string | null
  created_at: string
}

export interface TransactionCreate {
  amount: number
  account_number: string
  reference_account_number?: string
  timestamp: string
  description: string
  category?: string
  status?: TransactionStatus
  reference_transaction_id?: string
  receipt_id?: string
  currency?: string
  tags?: string[]
  notes?: string
}

export interface TransactionUpdate {
  amount?: number
  account_number?: string
  reference_account_number?: string
  timestamp?: string
  description?: string
  category?: string
  status?: TransactionStatus
  notes?: string
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export interface BalanceDataPoint {
  date: string
  balance: string
}

export interface BalanceSeries {
  account_name: string
  account_number: string
  currency: string
  data: BalanceDataPoint[]
}

export interface BalanceHistoryResponse {
  series: BalanceSeries[]
}

export interface MonthlyData {
  month: number
  month_name: string
  income: string
  expense: string
}

export interface IncomeExpenseResponse {
  year: number
  monthly: MonthlyData[]
}

export interface AccountSummary {
  account_name: string
  balance: string
  currency: string
}

export interface DashboardSummary {
  total_balance: string
  currency: string
  accounts: AccountSummary[]
  ytd_income: string
  ytd_expense: string
  ytd_net: string
  as_of: string
}

export interface RecentTransaction {
  transaction_id: string
  timestamp: string
  amount: string
  currency: string
  account_number: string
  description: string
  category: string | null
  status: TransactionStatus
}

// ── Health ────────────────────────────────────────────────────────────────────
export interface OllamaHealth {
  status: 'ok' | 'unreachable'
  model: string
  available: boolean
  installed_models: string[]
}
