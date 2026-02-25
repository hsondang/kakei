import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { AccountInfo, AccountSnapshotCreate } from '../../types'

const schema = z.object({
  account_name: z.string().min(1, 'Required'),
  account_number: z.string().min(1, 'Required'),
  account_type: z.enum(['checking', 'saving', 'investment']),
  balance: z.number({ invalid_type_error: 'Required' }),
  currency: z.string().min(1),
  timestamp: z.string().min(1, 'Required'),
  notes: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface Props {
  defaultValues?: Partial<FormData>
  artifactId?: string
  accounts: AccountInfo[]
  onSubmit: (data: AccountSnapshotCreate) => Promise<void>
  onCancel: () => void
  isSubmitting?: boolean
}

export default function AccountSnapshotForm({
  defaultValues,
  artifactId,
  accounts,
  onSubmit,
  onCancel,
  isSubmitting,
}: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      account_type: 'checking',
      currency: 'USD',
      timestamp: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      ...defaultValues,
    },
  })

  const handleFormSubmit = async (data: FormData) => {
    await onSubmit({
      ...data,
      artifact_id: artifactId,
      notes: data.notes || undefined,
    })
  }

  const knownNames = [...new Set(accounts.map((a) => a.account_name))]

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      {/* Account Name */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Account Name <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          {...register('account_name')}
          list="account-names"
          placeholder="e.g. Chase Checking"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <datalist id="account-names">
          {knownNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        {errors.account_name && (
          <p className="text-xs text-red-500 mt-1">{errors.account_name.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Account Number */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Account Number <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...register('account_number')}
            placeholder="e.g. ****1234"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.account_number && (
            <p className="text-xs text-red-500 mt-1">{errors.account_number.message}</p>
          )}
        </div>

        {/* Account Type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
          <select
            {...register('account_type')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="checking">Checking</option>
            <option value="saving">Saving</option>
            <option value="investment">Investment</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Balance */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Balance <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            step="0.01"
            {...register('balance', { valueAsNumber: true })}
            placeholder="e.g. 5000.00"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.balance && (
            <p className="text-xs text-red-500 mt-1">{errors.balance.message}</p>
          )}
        </div>

        {/* Currency */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
          <input
            type="text"
            {...register('currency')}
            maxLength={3}
            placeholder="USD"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Timestamp */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Balance Date & Time <span className="text-red-500">*</span>
        </label>
        <input
          type="datetime-local"
          {...register('timestamp')}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {errors.timestamp && (
          <p className="text-xs text-red-500 mt-1">{errors.timestamp.message}</p>
        )}
      </div>

      {/* Notes */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
        <textarea
          {...register('notes')}
          rows={2}
          placeholder="Optional notes"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      {artifactId && (
        <p className="text-xs text-green-600 bg-green-50 rounded px-2 py-1">
          Screenshot attached (artifact ID: {artifactId.slice(0, 8)}…)
        </p>
      )}

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving…' : 'Save Snapshot'}
        </button>
      </div>
    </form>
  )
}
