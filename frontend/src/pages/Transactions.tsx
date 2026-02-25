import { format, parseISO } from 'date-fns'
import { Download, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  createTransaction,
  deleteTransaction,
  exportTransactionsUrl,
  listTransactions,
} from '../api/transactions'
import { listAccounts } from '../api/accounts'
import AccountSnapshotForm from '../components/forms/AccountSnapshotForm'
import TransactionForm from '../components/forms/TransactionForm'
import Modal from '../components/common/Modal'
import ParsedPreview from '../components/upload/ParsedPreview'
import ScreenshotUploader from '../components/upload/ScreenshotUploader'
import type {
  AccountInfo,
  ParsedDataResponse,
  Transaction,
  TransactionCreate,
} from '../types'

const CATEGORIES = [
  'food', 'transport', 'utilities', 'income', 'transfer',
  'shopping', 'healthcare', 'entertainment', 'other',
]

function parsedToTransactionDefaults(parsed: ParsedDataResponse): Partial<TransactionCreate> {
  const data = parsed.parsed_data
  if (data.type === 'transactions' && Array.isArray(data.transactions) && data.transactions.length > 0) {
    const t = data.transactions[0] as Record<string, unknown>
    return {
      amount: typeof t.amount === 'number' ? t.amount : undefined,
      description: typeof t.description === 'string' ? t.description : undefined,
      timestamp: typeof t.timestamp === 'string' ? t.timestamp.replace('T', 'T').slice(0, 16) : undefined,
      status: t.status === 'pending' ? 'pending' : 'completed',
      account_number: typeof t.account_number === 'string' ? t.account_number : undefined,
      currency: typeof t.currency === 'string' ? t.currency : undefined,
      category: typeof t.category === 'string' ? t.category : undefined,
    }
  }
  return {}
}

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<AccountInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [modalTab, setModalTab] = useState<'manual' | 'screenshot'>('manual')
  const [parsedResult, setParsedResult] = useState<ParsedDataResponse | null>(null)
  const [uploadedArtifactId, setUploadedArtifactId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Filters
  const [filterAccount, setFilterAccount] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterStart, setFilterStart] = useState('')
  const [filterEnd, setFilterEnd] = useState('')

  const fetchData = async () => {
    setLoading(true)
    try {
      const [txs, accs] = await Promise.all([
        listTransactions({
          account_number: filterAccount || undefined,
          category: filterCategory || undefined,
          status: filterStatus || undefined,
          start_date: filterStart || undefined,
          end_date: filterEnd || undefined,
        }),
        listAccounts(),
      ])
      setTransactions(txs)
      setAccounts(accs)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [filterAccount, filterCategory, filterStatus, filterStart, filterEnd])

  const handleCreate = async (data: TransactionCreate) => {
    setSubmitting(true)
    try {
      await createTransaction({
        ...data,
        receipt_id: uploadedArtifactId ?? undefined,
      })
      await fetchData()
      handleCloseModal()
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this transaction?')) return
    await deleteTransaction(id)
    setTransactions((prev) => prev.filter((t) => t.transaction_id !== id))
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setParsedResult(null)
    setUploadedArtifactId(null)
    setModalTab('manual')
  }

  const transactionDefaults = parsedResult ? parsedToTransactionDefaults(parsedResult) : {}

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Transactions</h1>
        <div className="flex gap-2">
          <a
            href={exportTransactionsUrl({
              start_date: filterStart || undefined,
              end_date: filterEnd || undefined,
            })}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-xl bg-white p-4 shadow-sm border border-gray-100">
        <input
          type="text"
          value={filterAccount}
          onChange={(e) => setFilterAccount(e.target.value)}
          placeholder="Account number"
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.charAt(0).toUpperCase() + c.slice(1)}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
        </select>
        <input
          type="date"
          value={filterStart}
          onChange={(e) => setFilterStart(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="date"
          value={filterEnd}
          onChange={(e) => setFilterEnd(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {(filterAccount || filterCategory || filterStatus || filterStart || filterEnd) && (
          <button
            onClick={() => {
              setFilterAccount('')
              setFilterCategory('')
              setFilterStatus('')
              setFilterStart('')
              setFilterEnd('')
            }}
            className="text-sm text-gray-400 hover:text-gray-600"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl bg-white shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm text-gray-400">Loading…</div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-400">No transactions found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50">
                <tr className="text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {transactions.map((t) => {
                  const amount = parseFloat(t.amount)
                  const isCredit = amount >= 0
                  return (
                    <tr key={t.transaction_id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                        {format(parseISO(t.timestamp), 'MMM d, yyyy')}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        {t.account_number}
                      </td>
                      <td className="px-4 py-3 max-w-[200px] truncate text-gray-700">
                        {t.description}
                      </td>
                      <td className="px-4 py-3">
                        {t.category ? (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs capitalize text-gray-600">
                            {t.category}
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-medium tabular-nums ${
                          isCredit ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {isCredit ? '+' : ''}
                        {amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        {' '}
                        <span className="text-xs font-normal text-gray-400">{t.currency}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            t.status === 'completed'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-yellow-100 text-yellow-700'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleDelete(t.transaction_id)}
                          className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      {showModal && (
        <Modal title="Add Transaction" onClose={handleCloseModal}>
          {/* Tabs */}
          <div className="mb-6 flex rounded-lg border border-gray-200 p-1 gap-1">
            {(['manual', 'screenshot'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setModalTab(tab)}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
                  modalTab === tab
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'manual' ? 'Manual Entry' : 'Upload Screenshot'}
              </button>
            ))}
          </div>

          {modalTab === 'screenshot' && (
            <div className="mb-6 space-y-4">
              <ScreenshotUploader
                onParsed={(result) => {
                  setParsedResult(result)
                  setModalTab('manual')
                }}
                onArtifactUploaded={(artifact) => setUploadedArtifactId(artifact.artifact_id)}
              />
            </div>
          )}

          {modalTab === 'manual' && (
            <>
              {parsedResult && <ParsedPreview result={parsedResult} />}
              <div className={parsedResult ? 'mt-4' : ''}>
                <TransactionForm
                  defaultValues={transactionDefaults as Parameters<typeof TransactionForm>[0]['defaultValues']}
                  receiptId={uploadedArtifactId ?? undefined}
                  accounts={accounts}
                  onSubmit={handleCreate}
                  onCancel={handleCloseModal}
                  isSubmitting={submitting}
                />
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
