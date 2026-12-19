import { useEffect } from 'react'
import { Icon } from './icons'

// Small transient toast used by the Lane A admin pages.
export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(onClose, 3500)
    return () => window.clearTimeout(id)
  }, [message, onClose])

  if (!message) return null
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-[120] flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl"
    >
      <Icon name="check" className="h-4 w-4 text-emerald-300" />
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="ml-1 text-slate-400 hover:text-white">
        <Icon name="close" className="h-4 w-4" />
      </button>
    </div>
  )
}
