import { Icon } from '../../components/icons'

// A static replica of the Ventord product screen: chat on the left,
// the assistant's tool calls on the right. Animated by Hero via .mock-step classes.
export function ProductMock() {
  return (
    <div className="mock glass mx-auto w-full max-w-5xl overflow-hidden rounded-2xl bg-slate-900/70 text-left shadow-2xl shadow-brand-500/10">
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-rose-400/80" />
        <span className="h-3 w-3 rounded-full bg-amber-300/80" />
        <span className="h-3 w-3 rounded-full bg-brand-400/80" />
        <span className="mx-auto rounded-md bg-white/5 px-14 py-1 text-xs text-white/40">app.ventord.com/conversations</span>
      </div>

      <div className="grid md:grid-cols-[1fr_300px]">
        {/* Chat */}
        <div className="space-y-3 p-5 sm:p-6">
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-500/20 text-brand-300">
              <Icon name="bot" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">Bisi · Bisi Styles</p>
              <p className="text-xs text-brand-300">● Replying in Pidgin</p>
            </div>
          </div>

          <p className="mock-step w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2.5 text-sm text-white">
            How much be the ankara gown? E still dey?
          </p>
          <p className="mock-step flex w-fit items-center gap-2 rounded-lg border border-dashed border-brand-400/40 px-3 py-1.5 font-mono text-xs text-brand-300 md:hidden">
            <Icon name="store" className="h-3.5 w-3.5" /> search_products → ₦18,500 · 6 in stock
          </p>
          <p className="mock-step ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-500 px-4 py-2.5 text-sm text-white shadow-lg shadow-brand-500/30">
            Yes! The Ankara gown na ₦18,500 and 6 still dey. You wan order am?
          </p>
          <p className="mock-step w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2.5 text-sm text-white">
            Abeg, deliver to Tanke.
          </p>
          <p className="mock-step ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-500 px-4 py-2.5 text-sm text-white shadow-lg shadow-brand-500/30">
            Delivery to Tanke na ₦1,000. Total: ₦19,500. Make I confirm your order?
          </p>
        </div>

        {/* Tool calls panel */}
        <aside className="hidden border-l border-white/10 bg-black/20 p-5 md:block">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Tool calls</p>
          <div className="mock-step mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="font-mono text-xs text-brand-300">search_products</p>
            <p className="mt-1 font-mono text-xs text-white/60">query: "ankara gown"</p>
            <div className="mt-2 rounded-lg bg-black/30 p-2 font-mono text-[11px] leading-relaxed text-white/80">
              {'{ name: "Ankara gown",'}<br />
              {'  price: 18500, stock: 6 }'}
            </div>
          </div>
          <div className="mock-step mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="font-mono text-xs text-brand-300">check_stock</p>
            <div className="mt-2 rounded-lg bg-black/30 p-2 font-mono text-[11px] text-white/80">{'{ stock: 6 }  ✓ verified'}</div>
          </div>
          <p className="mock-step mt-4 text-xs leading-relaxed text-white/40">
            Every price and stock count comes from your product list. Never from the model’s memory.
          </p>
        </aside>
      </div>
    </div>
  )
}
