import { useEffect, useMemo, useRef, useState } from 'react'
import { inboxApi, type Conversation, type Message } from '../lib/laneAApi'

function cn(...xs: Array<string | false | null | undefined>) { return xs.filter(Boolean).join(' ') }

function initials(name?: string | null) {
  const parts = (name || 'Customer').trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || 'C') + (parts[1]?.[0] || '')).toUpperCase()
}

function fmtTime(iso?: string | null) {
  if (!iso) return ''
  try { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) } catch { return '' }
}

function badge(status: string) {
  const map: Record<string, string> = {
    agent: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    needs_seller: 'bg-amber-50 text-amber-800 ring-amber-200',
    awaiting_payment: 'bg-blue-50 text-blue-700 ring-blue-200',
    paid: 'bg-slate-100 text-slate-700 ring-slate-200',
  }
  return map[status] || 'bg-slate-100 text-slate-700 ring-slate-200'
}

function Bubble({ m, side, onButton, usedButtons, onUsedButton }: { m: Message; side: 'left' | 'right'; onButton?: (label: string, key: string) => void; usedButtons?: Set<string>; onUsedButton?: (key: string) => void }) {
  const isSystem = m.role === 'system'
  if (isSystem) {
    return (
      <div className="my-2 flex justify-center">
        <div className="max-w-[90%] rounded-full bg-slate-100 px-3 py-1 text-[11px] text-slate-600">{m.content}</div>
      </div>
    )
  }
  const isRight = side === 'right'
  const payload: any = m.payload || {}
  return (
    <div className={cn('my-2 flex', isRight ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm', isRight ? 'bg-[#0f766e] text-white rounded-br-md' : 'bg-white text-slate-900 ring-1 ring-slate-200 rounded-bl-md')}>
        {m.type === 'image' && payload?.url ? (
          <a href={payload.url} target="_blank" rel="noreferrer" className="block">
            <img src={payload.url} alt={payload.alt || 'Image'} className="max-h-56 rounded-lg object-cover" />
          </a>
        ) : null}
        {m.content ? <div className="whitespace-pre-wrap break-words">{m.content}</div> : null}

        {m.type === 'buttons' && Array.isArray(payload?.buttons) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {payload.buttons.map((b: any, i: number) => {
              const key = `${m.id}:${b.id || i}`
              const used = usedButtons?.has(key)
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!onButton || used}
                  onClick={() => { onButton?.(String(b.label || b.id || ''), key); onUsedButton?.(key) }}
                  className={cn('rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition',
                    isRight ? 'bg-white/15 text-white ring-white/30 disabled:opacity-60' : 'bg-teal-50 text-teal-800 ring-teal-200 hover:bg-teal-100 disabled:opacity-50')}
                >
                  {b.label || b.id}{used ? ' ✓' : ''}
                </button>
              )
            })}
          </div>
        )}

        {m.type === 'list' && Array.isArray(payload?.sections) && (
          <ListMessage payload={payload} onPick={onButton ? (label) => onButton(label, `${m.id}:list`) : undefined} alignRight={isRight} />
        )}

        {m.type === 'cta_url' && payload?.url && (
          <a href={payload.url} target="_blank" rel="noreferrer" className={cn('mt-2 inline-flex rounded-lg px-3 py-2 text-xs font-semibold', isRight ? 'bg-white text-teal-800' : 'bg-teal-700 text-white')}>
            {payload.label || 'Open link'}
          </a>
        )}

        <div className={cn('mt-1 text-[10px]', isRight ? 'text-teal-50/80' : 'text-slate-400')}>{fmtTime(m.created_at)}</div>
      </div>
    </div>
  )
}

function ListMessage({ payload, onPick, alignRight }: { payload: any; onPick?: (label: string) => void; alignRight: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen(true)} className={cn('rounded-lg px-3 py-2 text-xs font-semibold ring-1', alignRight ? 'bg-white/15 text-white ring-white/30' : 'bg-slate-50 text-slate-800 ring-slate-200 hover:bg-slate-100')}>
        {payload.button || 'View options'}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900">Options</div>
              <button onClick={() => setOpen(false)} className="text-sm text-slate-500">Close</button>
            </div>
            <div className="max-h-[60vh] space-y-3 overflow-auto">
              {payload.sections.map((s: any, si: number) => (
                <div key={si}>
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{s.title}</div>
                  <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                    {(s.rows || []).map((r: any, ri: number) => (
                      <button key={r.id || ri} type="button" disabled={!onPick} onClick={() => { onPick?.(r.title || r.id); setOpen(false) }} className="flex w-full items-start justify-between gap-3 border-b border-slate-100 px-3 py-2 text-left last:border-b-0 hover:bg-slate-50 disabled:opacity-50">
                        <span>
                          <span className="block text-sm text-slate-900">{r.title}</span>
                          {r.description ? <span className="block text-xs text-slate-500">{r.description}</span> : null}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function InboxPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [activeConv, setActiveConv] = useState<Conversation | null>(null)
  const [query, setQuery] = useState('')
  const [loadingList, setLoadingList] = useState(true)
  const [loadingThread, setLoadingThread] = useState(false)
  const [composer, setComposer] = useState('')
  const [custComposer, setCustComposer] = useState('')
  const [sending, setSending] = useState(false)
  const [sendingCust, setSendingCust] = useState(false)
  const [mobileView, setMobileView] = useState<'list' | 'thread' | 'customer'>('list')
  const [usedButtons, setUsedButtons] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const pollRef = useRef<number | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter(c => (c.customer_name || '').toLowerCase().includes(q) || (c.customer_phone || '').toLowerCase().includes(q) || (c.last_message || '').toLowerCase().includes(q))
  }, [conversations, query])

  async function loadList(silent = false) {
    try {
      if (!silent) setLoadingList(true)
      const res = await inboxApi.listConversations()
      setConversations(res.conversations)
      if (!selectedId && res.conversations[0]) setSelectedId(res.conversations[0].id)
    } catch (e: any) {
      if (!silent) setError(e?.message || 'Could not load conversations.')
    } finally {
      if (!silent) setLoadingList(false)
    }
  }

  async function loadThread(id: string, silent = false) {
    try {
      if (!silent) setLoadingThread(true)
      const res = await inboxApi.getMessages(id)
      setActiveConv(res.conversation)
      setMessages(res.messages)
    } catch (e: any) {
      if (!silent) setError(e?.message || 'Could not load messages.')
    } finally {
      if (!silent) setLoadingThread(false)
    }
  }

  useEffect(() => { loadList() }, [])
  useEffect(() => { if (selectedId) loadThread(selectedId) }, [selectedId])

  useEffect(() => {
    function tick() {
      if (document.hidden) return
      loadList(true)
      if (selectedId) loadThread(selectedId, true)
    }
    pollRef.current = window.setInterval(tick, 3000)
    return () => { if (pollRef.current) window.clearInterval(pollRef.current) }
  }, [selectedId])

  async function openConversation(id: string) {
    setSelectedId(id)
    setMobileView('thread')
  }

  async function createNew() {
    const name = window.prompt('Customer name (optional):') || undefined
    const res = await inboxApi.createConversation({ customer_name: name, channel: 'simulated' })
    await loadList(true)
    setSelectedId(res.conversation.id)
    setMobileView('thread')
  }

  async function sendSeller() {
    if (!selectedId || !composer.trim() || sending) return
    setSending(true)
    try {
      await inboxApi.sendMessage(selectedId, { content: composer.trim(), as: 'seller', type: 'text' })
      setComposer('')
      await loadThread(selectedId, true)
      await loadList(true)
    } catch (e: any) { setError(e?.message || 'Could not send message.') }
    finally { setSending(false) }
  }

  async function sendCustomer(text?: string) {
    const content = (text ?? custComposer).trim()
    if (!selectedId || !content || sendingCust) return
    setSendingCust(true)
    try {
      await inboxApi.sendMessage(selectedId, { content, as: 'customer', type: 'text' })
      setCustComposer('')
      await loadThread(selectedId, true)
      await loadList(true)
    } catch (e: any) { setError(e?.message || 'Could not send message.') }
    finally { setSendingCust(false) }
  }

  async function takeover() {
    if (!selectedId) return
    await inboxApi.takeover(selectedId)
    await loadThread(selectedId, true); await loadList(true)
  }
  async function handback() {
    if (!selectedId) return
    await inboxApi.handback(selectedId)
    await loadThread(selectedId, true); await loadList(true)
  }

  const threadMessages = messages.filter(m => !(m.role === 'system' && m.payload && (m.payload as any).tool))
  const toolTraces = messages.filter(m => m.role === 'system' && (m.payload as any)?.tool)

  return (
    <div className="flex h-[calc(100vh-6rem)] min-h-[560px] flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Inbox</h1>
          <p className="text-sm text-slate-600">Conversations across WhatsApp, store link, and simulated chats.</p>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button onClick={() => setMobileView('list')} className={cn('rounded-lg px-3 py-2 text-sm', mobileView==='list'?'bg-slate-900 text-white':'bg-white ring-1 ring-slate-200')}>List</button>
          <button onClick={() => setMobileView('thread')} className={cn('rounded-lg px-3 py-2 text-sm', mobileView==='thread'?'bg-slate-900 text-white':'bg-white ring-1 ring-slate-200')}>Thread</button>
          <button onClick={() => setMobileView('customer')} className={cn('rounded-lg px-3 py-2 text-sm', mobileView==='customer'?'bg-slate-900 text-white':'bg-white ring-1 ring-slate-200')}>Customer view</button>
        </div>
      </div>

      {error && <div className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{error}</div>}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-[320px_minmax(0,1fr)_360px]">
        {/* Left: conversation list */}
        <section className={cn('min-h-0 rounded-2xl bg-white ring-1 ring-slate-200', mobileView !== 'list' && 'hidden md:block')}>
          <div className="border-b border-slate-200 p-3">
            <div className="flex gap-2">
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search customer..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500" />
              <button onClick={createNew} className="rounded-xl bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800">New</button>
            </div>
          </div>
          <div className="h-[calc(100%-61px)] overflow-auto">
            {loadingList ? <div className="p-4 text-sm text-slate-500">Loading...</div> : filtered.length === 0 ? <div className="p-4 text-sm text-slate-500">No conversations yet.</div> : filtered.map(c => (
              <button key={c.id} onClick={() => openConversation(c.id)} className={cn('flex w-full items-start gap-3 border-b border-slate-100 px-3 py-3 text-left hover:bg-slate-50', selectedId===c.id && 'bg-teal-50/60')}>
                <div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">{initials(c.customer_name)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="truncate text-sm font-semibold text-slate-900">{c.customer_name || 'New customer'}</div>
                    {c.unread && <span className="h-2 w-2 rounded-full bg-teal-600" />}
                    <div className="ml-auto text-[11px] text-slate-400">{fmtTime(c.last_message_at || c.updated_at)}</div>
                  </div>
                  <div className="truncate text-xs text-slate-500">{c.last_message || 'No messages yet'}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset', badge(c.status))}>{c.status.replace('_',' ')}</span>
                    <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 ring-1 ring-inset ring-slate-200">{c.channel}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Middle: seller thread */}
        <section className={cn('min-h-0 rounded-2xl bg-white ring-1 ring-slate-200 flex flex-col', mobileView !== 'thread' && 'hidden md:flex')}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">{activeConv?.customer_name || 'Select a conversation'}</div>
              <div className="truncate text-xs text-slate-500">{activeConv?.customer_phone || activeConv?.channel || '—'}</div>
            </div>
            <div className="flex items-center gap-2">
              {activeConv?.status === 'needs_seller' ? (
                <button onClick={handback} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800">Hand back</button>
              ) : (
                <button onClick={takeover} disabled={!activeConv} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50">Take over</button>
              )}
            </div>
          </div>

          {activeConv?.status === 'needs_seller' && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
              Agent paused. Seller is handling this conversation. {activeConv.handoff_reason ? `Reason: ${activeConv.handoff_reason}` : ''}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-auto bg-slate-50 px-4 py-3">
            {loadingThread ? <div className="text-sm text-slate-500">Loading messages...</div> : !selectedId ? <div className="text-sm text-slate-500">Pick a conversation.</div> : threadMessages.map(m => (
              <Bubble key={m.id} m={m} side={m.role === 'customer' ? 'left' : 'right'} />
            ))}
          </div>

          {toolTraces.length > 0 && (
            <details className="border-t border-slate-200 px-4 py-2">
              <summary className="cursor-pointer text-xs font-medium text-slate-600">Agent actions ({toolTraces.length})</summary>
              <div className="mt-2 max-h-40 space-y-2 overflow-auto">
                {toolTraces.slice(-20).map(t => (
                  <div key={t.id} className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700 ring-1 ring-slate-200">
                    <div className="font-semibold">{(t.payload as any)?.tool || 'tool'}</div>
                    <pre className="mt-1 overflow-auto whitespace-pre-wrap">{JSON.stringify((t.payload as any)?.args ?? {}, null, 0)}</pre>
                  </div>
                ))}
              </div>
            </details>
          )}

          <div className="border-t border-slate-200 p-3">
            <div className="flex gap-2">
              <input value={composer} onChange={e => setComposer(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendSeller() } }} placeholder="Reply as seller..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500" />
              <button onClick={sendSeller} disabled={!selectedId || sending || !composer.trim()} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send</button>
            </div>
          </div>
        </section>

        {/* Right: simulated customer view */}
        <section className={cn('min-h-0 rounded-2xl bg-white ring-1 ring-slate-200 flex flex-col', mobileView !== 'customer' && 'hidden md:flex')}>
          <div className="border-b border-slate-200 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">Customer view</div>
                <div className="text-xs text-slate-500">Simulated customer chat</div>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">Phone preview</span>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 justify-center bg-slate-100 p-3">
            <div className="flex min-h-0 w-full max-w-[360px] flex-col overflow-hidden rounded-[28px] border border-slate-300 bg-[#efeae2] shadow-sm">
              <div className="bg-[#075e54] px-4 py-3 text-white">
                <div className="text-sm font-semibold">{activeConv?.customer_name || 'Customer'}</div>
                <div className="text-[11px] text-white/80">simulated chat</div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto px-3 py-3">
                {messages.map(m => (
                  <Bubble key={m.id} m={m} side={m.role === 'customer' ? 'right' : 'left'} onButton={(label, key) => { setUsedButtons((prev) => new Set([...prev, key])); sendCustomer(label) }} usedButtons={usedButtons} />
                ))}
              </div>
              <div className="border-t border-slate-200 bg-white p-2">
                <div className="flex gap-2">
                  <input value={custComposer} onChange={e => setCustComposer(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendCustomer() } }} placeholder="Type as customer..." className="w-full rounded-full border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500" />
                  <button onClick={() => sendCustomer()} disabled={!selectedId || sendingCust || !custComposer.trim()} className="rounded-full bg-[#075e54] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send</button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default InboxPage
