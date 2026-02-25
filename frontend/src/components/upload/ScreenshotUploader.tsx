import { ImageIcon, Loader2, Sparkles, UploadCloud, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { parseArtifact, uploadArtifact } from '../../api/artifacts'
import type { Artifact, ParsedDataResponse } from '../../types'

interface Props {
  onParsed: (data: ParsedDataResponse) => void
  onArtifactUploaded?: (artifact: Artifact) => void
}

export default function ScreenshotUploader({ onParsed, onArtifactUploaded }: Props) {
  const [artifact, setArtifact] = useState<Artifact | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (!file) return
      setError(null)
      setPreview(URL.createObjectURL(file))
      setUploading(true)
      try {
        const uploaded = await uploadArtifact(file)
        setArtifact(uploaded)
        onArtifactUploaded?.(uploaded)
      } catch {
        setError('Upload failed. Please try again.')
      } finally {
        setUploading(false)
      }
    },
    [onArtifactUploaded],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'] },
    maxFiles: 1,
  })

  const handleParse = async () => {
    if (!artifact) return
    setParsing(true)
    setError(null)
    try {
      const result = await parseArtifact(artifact.artifact_id)
      onParsed(result)
    } catch {
      setError('AI parsing failed. You can still fill in the form manually.')
    } finally {
      setParsing(false)
    }
  }

  const handleClear = () => {
    setArtifact(null)
    setPreview(null)
    setError(null)
  }

  return (
    <div className="space-y-4">
      {!preview ? (
        <div
          {...getRootProps()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 transition-colors ${
            isDragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
          }`}
        >
          <input {...getInputProps()} />
          <UploadCloud className="h-10 w-10 text-gray-400" />
          <div className="text-center">
            <p className="text-sm font-medium text-gray-700">
              {isDragActive ? 'Drop the screenshot here' : 'Drag & drop a screenshot'}
            </p>
            <p className="text-xs text-gray-500 mt-1">or click to browse — PNG, JPG, WEBP</p>
          </div>
        </div>
      ) : (
        <div className="relative rounded-xl border border-gray-200 overflow-hidden">
          <img
            src={preview}
            alt="Uploaded screenshot"
            className="max-h-64 w-full object-contain bg-gray-100"
          />
          <button
            onClick={handleClear}
            className="absolute right-2 top-2 rounded-full bg-white p-1 shadow hover:bg-gray-100"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
          <div className="flex items-center gap-2 border-t bg-white p-3">
            <ImageIcon className="h-4 w-4 text-gray-400" />
            <span className="text-xs text-gray-500 flex-1">
              {artifact ? 'Uploaded ✓' : uploading ? 'Uploading…' : 'Ready to upload'}
            </span>
            {artifact && (
              <button
                onClick={handleParse}
                disabled={parsing}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {parsing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {parsing ? 'Parsing…' : 'Parse with AI'}
              </button>
            )}
            {uploading && <Loader2 className="h-4 w-4 animate-spin text-blue-500" />}
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  )
}
