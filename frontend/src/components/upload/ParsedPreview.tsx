import { AlertTriangle, CheckCircle, Info } from 'lucide-react'
import type { ParsedDataResponse } from '../../types'

interface Props {
  result: ParsedDataResponse
}

const confidenceConfig = {
  high: { icon: CheckCircle, color: 'text-green-600 bg-green-50 border-green-200', label: 'High confidence' },
  medium: { icon: Info, color: 'text-yellow-600 bg-yellow-50 border-yellow-200', label: 'Medium confidence' },
  low: { icon: AlertTriangle, color: 'text-red-600 bg-red-50 border-red-200', label: 'Low confidence — review carefully' },
}

export default function ParsedPreview({ result }: Props) {
  if (result.parse_error) {
    return (
      <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700">
        <p className="font-medium">Could not parse the image automatically.</p>
        <p className="mt-1 text-xs">The AI could not extract structured data. Please fill in the form manually.</p>
      </div>
    )
  }

  const data = result.parsed_data
  const confidence = (data.extraction_confidence as string | undefined) ?? 'low'
  const cfg = confidenceConfig[confidence as keyof typeof confidenceConfig] ?? confidenceConfig.low
  const Icon = cfg.icon

  return (
    <div className={`rounded-lg border p-4 text-sm ${cfg.color}`}>
      <div className="flex items-center gap-2 font-medium mb-2">
        <Icon className="h-4 w-4" />
        <span>AI Extracted — {cfg.label}</span>
      </div>
      <p className="text-xs opacity-75">
        Review the pre-filled fields below. The AI may make mistakes — always verify before saving.
      </p>
    </div>
  )
}
