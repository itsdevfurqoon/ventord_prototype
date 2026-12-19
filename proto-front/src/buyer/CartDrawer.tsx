import { Icon } from '../components/icons'
import { formatNaira } from '../lib/format'
import { useCart } from './CartContext'

export function CartDrawer({ open, onClose, onCheckout }: { open: boolean; onClose: () => void; onCheckout: () => void }) {
  const { items, inc, dec, remove, subtotal, count } = useCart()
  return (
    <div className={`fixed inset-0 z-[80] ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-slate-950/40 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <aside className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`} role="dialog" aria-modal="true" aria-label="Cart">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your cart</h2>
            <p className="text-sm text-slate-500">{count} {count === 1 ? 'item' : 'items'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close cart" className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="close" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <Icon name="cart" className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 font-medium text-slate-700">Your cart is empty</p>
              <p className="mt-1 text-sm">Add items to get started.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map(({ product: p, quantity }) => {
                const soldOut = p.stock_status === 'sold_out'
                const atMax = quantity >= 20 // cap without exposing exact stock
                return (
                  <li key={p.id} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-slate-400"><Icon name="box" className="h-6 w-6" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-semibold text-slate-900">{p.name}</p>
                        <button type="button" onClick={() => remove(p.id)} aria-label={`Remove ${p.name}`} className="text-slate-400 hover:text-red-600"><Icon name="trash" className="h-4 w-4" /></button>
                      </div>
                      <p className="text-sm text-slate-500">{formatNaira(p.price)}</p>
                      {soldOut && <p className="mt-1 text-xs font-medium text-red-600">Sold out — remove to continue</p>}
                      <div className="mt-2 flex items-center gap-2">
                        <button type="button" onClick={() => dec(p.id)} aria-label="Decrease quantity" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50">-</button>
                        <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
                        <button type="button" onClick={() => inc(p.id)} disabled={atMax || soldOut} aria-label="Increase quantity" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40">+</button>
                        {atMax && <span className="text-xs text-slate-500">Max 20</span>}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-200 px-5 py-4 space-y-3">
          <div className="flex items-center justify-between text-base font-semibold text-slate-900">
            <span>Subtotal</span>
            <span>{formatNaira(subtotal)}</span>
          </div>
          <p className="text-xs text-slate-500">Delivery fee is calculated at checkout.</p>
          <button type="button" disabled={items.length === 0 || items.some((i) => i.product.stock_status === 'sold_out')} onClick={onCheckout} className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">
            Checkout
          </button>
        </div>
      </aside>
    </div>
  )
}
