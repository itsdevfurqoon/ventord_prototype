import { useEffect, useMemo, useRef, useState } from 'react'
import { MAX_IMAGE_BYTES } from '../pages/setup/types'

type Props = {
  label: string
  hint: string
  file: File | null
  onChange: (file: File | null) => void
  shape?: 'square' | 'round'
  fallback?: string
  currentImage?: string | null
}

export function ImageUpload({ label, hint, file, onChange, shape = 'square', fallback = '+', currentImage }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  // Derived from `file`, so no state is needed; the old URL is released when it changes.
  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview)
    }
  }, [filePreview])

  function pick(f: File | undefined) {
    if (!f) return
    if (!f.type.startsWith('image/')) return setError('Please choose an image file.')
    if (f.size > MAX_IMAGE_BYTES) return setError('Image must be 2 MB or smaller.')
    setError('')
    onChange(f)
  }

  const radius = shape === 'round' ? 'rounded-full' : 'rounded-2xl'

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label={`Upload ${label}`}
          className={`grid h-24 w-24 shrink-0 place-items-center overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 text-2xl text-slate-400 transition hover:border-brand-500 hover:bg-brand-50 ${radius}`}
        >
          {filePreview || currentImage ? <img src={filePreview ?? currentImage ?? ''} alt="" className="h-full w-full object-cover" /> : fallback}
        </button>
        <div className="text-sm">
          <div className="flex gap-3">
            <button type="button" onClick={() => inputRef.current?.click()} className="font-semibold text-brand-700 hover:underline">
              {file ? 'Change' : 'Upload'}
            </button>
            {file && (
              <button type="button" onClick={() => onChange(null)} className="font-semibold text-slate-500 hover:underline">
                Remove
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}
