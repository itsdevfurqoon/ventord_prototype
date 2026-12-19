import { useState } from 'react'
import { Modal } from '../../components/Modal'
import { ErrorBox } from '../../components/Field'
import { ApiError, productsApi, type Product } from '../../lib/api'

type Props = { product: Product; onDeleted: (id: string) => void; onCancel: () => void }

export function DeleteDialog({ product, onDeleted, onCancel }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await productsApi.remove(product.id)
      onDeleted(product.id)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the product.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Delete product?" onClose={onCancel}>
      <div className="space-y-4">
        {error && <ErrorBox message={error} />}
        <p className="text-slate-600">
          <b className="text-slate-900">{product.name}</b> will be removed from your shop and the assistant will stop offering it. This can’t be undone.
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onCancel} data-autofocus className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          <button type="button" onClick={confirm} disabled={busy} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white transition hover:bg-red-700 disabled:opacity-70">
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
