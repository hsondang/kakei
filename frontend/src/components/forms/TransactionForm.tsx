import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import type { AccountInfo, TransactionCreate } from '../../types'

const CATEGORIES = [
  'food', 'transport', 'utilities', 'income', 'transfer',
  'shopping', 'healthcare', 'entertainment', 'other',
]

const schema = z.object({
  amount: z.number({ invalid_type_error: 'Required' }),
  account_number: z.string().min(1, 'Required'),
  reference_account_number: z.string().optional(),
  timestamp: z.string().min(1, 'Required'),
  description: z.string().min(1, 'Required'),
  category: z.string().optional(),
  status: z.enum(['completed', 'pending']),
  currency: z.string().min(1),
  notes: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface Props {
  defaultValues?: Partial<FormData>
  receiptId?: string
  accounts: AccountInfo[]
  onSubmit: (data: TransactionCreate) => Promise<void>
  onCancel: () => void
  isSubmitting?: boolean
}

function toLocalDatetimeString(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

export default function TransactionForm({
  defaultValues,
  receiptId,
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
      status: 'completed',
      currency: 'USD',
      timestamp: toLocalDatetimeString(new Date()),
      ...defaultValues,
    },
  })

  const handleFormSubmit = async (data: FormData) => {
    await onSubmit({
      ...data,
      receipt_id: receiptId,
      reference_account_number: data.reference_account_number || undefined,
      category: data.category || undefined,
      notes: data.notes || undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        {/* Amount */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Amount <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            step="0.01"
            {...register('amount', { valueAsNumber: true })}
            placeholder="e.g. -50.00 or 2000.00"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-400 mt-0.5">Negative = debit, positive = credit</p>
          {errors.amount && <p className="text-xs text-red-500 mt-1">{errors.amount.message}</p>}
        </div>

        {/* Currency */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
          <input
            type="text"
            {...register('currency')}
            placeholder="USD"
            maxLength={3}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Account Number */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Account Number <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          {...register('account_number')}
          list="account-numbers"
          placeholder="e.g. ****1234"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <datalist id="account-numbers">
          {accounts.map((a) => (
            <option key={a.account_number} value={a.account_number}>
              {a.account_name}
            </option>
          ))}
        </datalist>
        {errors.account_number && (
          <p className="text-xs text-red-500 mt-1">{errors.account_number.message}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          {...register('description')}
          placeholder="e.g. Grocery store"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {errors.description && (
          <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Timestamp */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Date & Time <span className="text-red-500">*</span>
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

        {/* Status */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select
            {...register('status')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <select
            {...register('category')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">— select —</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {/* Reference Account */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Reference Account
          </label>
          <input
            type="text"
            {...register('reference_account_number')}
            placeholder="Counterparty account (optional)"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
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

      {receiptId && (
        <p className="text-xs text-green-600 bg-green-50 rounded px-2 py-1">
          Receipt attached (artifact ID: {receiptId.slice(0, 8)}…)
        </p>
      )}

      {/* Actions */}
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
          {isSubmitting ? 'Saving…' : 'Save Transaction'}
        </button>
      </div>
    </form>
  )
}
