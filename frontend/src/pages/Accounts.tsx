import { format, parseISO } from 'date-fns'
import { Plus, Trash2, TrendingUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createSnapshot, deleteSnapshot, listAccounts, listSnapshots } from '../api/accounts'
import AccountSnapshotForm from '../components/forms/AccountSnapshotForm'
import Modal from '../components/common/Modal'
import ParsedPreview from '../components/upload/ParsedPreview'
import ScreenshotUploader from '../components/upload/ScreenshotUploader'
import type {
  AccountInfo,
  AccountSnapshot,
  AccountSnapshotCreate,
  ParsedDataResponse,
} from '../types'

function parsedToSnapshotDefaults(parsed: ParsedDataResponse): Partial<AccountSnapshotCreate> {
  const data = parsed.parsed_data
  if (data.type === 'account_snapshot') {
    const d = data as Record<string, unknown>
    return {
      account_name: typeof d.account_name === 'string' ? d.account_name : undefined,
      account_number: typeof d.account_number === 'string' ? d.account_number : undefined,
      account_type:
        d.account_type === 'saving' ? 'saving'
        : d.account_type === 'investment' ? 'investment'
        : 'checking',
      balance: typeof d.balance === 'number' ? d.balance : undefined,
      currency: typeof d.currency === 'string' ? d.currency : undefined,
      timestamp:
        typeof d.timestamp === 'string' ? d.timestamp.slice(0, 16) : undefined,
    }
  }
  return {}
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: 'Checking',
  saving: 'Savings',
  investment: 'Investment',
}

const ACCOUNT_TYPE_COLORS: Record<string, string> = {
  checking: 'bg-blue-100 text-blue-700',
  saving: 'bg-green-100 text-green-700',
  investment: 'bg-purple-100 text-purple-700',
}

export default function Accounts() {
  const [accounts, setAccounts] = useState<AccountInfo[]>([])
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null)
  const [snapshots, setSnapshots] = useState<AccountSnapshot[]>([])
  const [loadingSnapshots, setLoadingSnapshots] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [modalTab, setModalTab] = useState<'manual' | 'screenshot'>('manual')
  const [parsedResult, setParsedResult] = useState<ParsedDataResponse | null>(null)
  const [uploadedArtifactId, setUploadedArtifactId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fetchAccounts = async () => {
    const data = await listAccounts()
    setAccounts(data)
  }

  useEffect(() => {
    fetchAccounts()
  }, [])

  const handleSelectAccount = async (name: string) => {
    if (selectedAccount === name) {
      setSelectedAccount(null)
      setSnapshots([])
      return
    }
    setSelectedAccount(name)
    setLoadingSnapshots(true)
    try {
      const data = await listSnapshots({ account_name: name })
      setSnapshots(data)
    } finally {
      setLoadingSnapshots(false)
    }
  }

  const handleCreate = async (data: AccountSnapshotCreate) => {
    setSubmitting(true)
    try {
      await createSnapshot({ ...data, artifact_id: uploadedArtifactId ?? undefined })
      await fetchAccounts()
      if (selectedAccount) {
        const updated = await listSnapshots({ account_name: selectedAccount })
        setSnapshots(updated)
      }
      handleCloseModal()
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSnapshot = async (id: string) => {
    if (!confirm('Delete this snapshot?')) return
    await deleteSnapshot(id)
    setSnapshots((prev) => prev.filter((s) => s.snapshot_id !== id))
    await fetchAccounts()
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setParsedResult(null)
    setUploadedArtifactId(null)
    setModalTab('manual')
  }

  const snapshotDefaults = parsedResult ? parsedToSnapshotDefaults(parsedResult) : {}

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Accounts</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Snapshot
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-xl bg-white p-12 text-center shadow-sm border border-gray-100">
          <TrendingUp className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-4 text-sm text-gray-400">No accounts yet. Add your first snapshot.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
            <div key={account.account_name}>
              <button
                onClick={() => handleSelectAccount(account.account_name)}
                className={`w-full rounded-xl p-5 text-left shadow-sm border transition-all ${
                  selectedAccount === account.account_name
                    ? 'border-blue-300 bg-blue-50'
                    : 'border-gray-100 bg-white hover:border-gray-200 hover:shadow'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-gray-800">{account.account_name}</p>
                    <p className="mt-0.5 font-mono text-xs text-gray-400">
                      {account.account_number}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      ACCOUNT_TYPE_COLORS[account.account_type] ?? 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {ACCOUNT_TYPE_LABELS[account.account_type] ?? account.account_type}
                  </span>
                </div>
                <div className="mt-4">
                  <p className="text-2xl font-bold tabular-nums text-gray-800">
                    {parseFloat(account.latest_balance ?? '0').toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                    {' '}
                    <span className="text-sm font-normal text-gray-400">{account.currency}</span>
                  </p>
                  {account.last_updated && (
                    <p className="mt-1 text-xs text-gray-400">
                      Updated {format(parseISO(account.last_updated), 'MMM d, yyyy')}
                    </p>
                  )}
                </div>
              </button>

              {/* Snapshot history panel */}
              {selectedAccount === account.account_name && (
                <div className="mt-2 rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
                  <h3 className="mb-3 text-sm font-semibold text-gray-700">Snapshot History</h3>
                  {loadingSnapshots ? (
                    <p className="text-center text-sm text-gray-400">Loading…</p>
                  ) : snapshots.length === 0 ? (
                    <p className="text-sm text-gray-400">No snapshots</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {snapshots.map((s) => (
                        <div
                          key={s.snapshot_id}
                          className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm"
                        >
                          <div>
                            <p className="font-medium tabular-nums text-gray-700">
                              {parseFloat(s.balance).toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                              })}{' '}
                              <span className="text-xs font-normal text-gray-400">{s.currency}</span>
                            </p>
                            <p className="text-xs text-gray-400">
                              {format(parseISO(s.timestamp), 'MMM d, yyyy HH:mm')}
                            </p>
                          </div>
                          <button
                            onClick={() => handleDeleteSnapshot(s.snapshot_id)}
                            className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Snapshot Modal */}
      {showModal && (
        <Modal title="Add Account Snapshot" onClose={handleCloseModal}>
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
            <div className="mb-6">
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
                <AccountSnapshotForm
                  defaultValues={snapshotDefaults as Parameters<typeof AccountSnapshotForm>[0]['defaultValues']}
                  artifactId={uploadedArtifactId ?? undefined}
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
