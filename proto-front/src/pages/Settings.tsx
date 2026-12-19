import { useCallback, useState } from 'react'
import { Icon, type IconName } from '../components/icons'
import { Skeleton, ErrorState } from '../components/ui'
import { Toast } from '../components/Toast'
import { settingsApi, type ShopSettings } from '../lib/laneAApi'
import { useAsync } from '../lib/useAsync'
import { Agent } from './settings/Agent'
import { DeliveryRates } from './settings/DeliveryRates'
import { Handoff } from './settings/Handoff'
import { Knowledge } from './settings/Knowledge'
import { Payment } from './settings/Payment'
import { Shop } from './settings/Shop'

type TabId = 'payment' | 'delivery' | 'handoff' | 'shop' | 'agent' | 'knowledge'

const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'payment', label: 'Payment', icon: 'naira' },
  { id: 'delivery', label: 'Delivery rates', icon: 'truck' },
  { id: 'handoff', label: 'Handoff', icon: 'hand' },
  { id: 'shop', label: 'Shop', icon: 'store' },
  { id: 'agent', label: 'Agent', icon: 'chat' },
  { id: 'knowledge', label: 'Knowledge', icon: 'book' },
]

export function SettingsPage() {
  const { data, error, loading, reload, setData } = useAsync(() => settingsApi.get())
  const [tab, setTab] = useState<TabId>('payment')
  const [toast, setToast] = useState<string | null>(null)
  const onToast = useCallback((message: string) => setToast(message), [])

  const settings = data?.settings ?? null
  const onSaved = (next: ShopSettings) => setData({ settings: next })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Settings</h1>
        <p className="mt-1 text-slate-500">Set up how your shop, assistant, payments and deliveries work.</p>
      </div>

      <nav aria-label="Settings sections" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === item.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Icon name={item.icon} className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </nav>

      {loading && !data ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : error || !settings ? (
        <ErrorState message={error || 'Could not load settings.'} onRetry={reload} />
      ) : (
        <>
          {tab === 'payment' && <Payment settings={settings} onSaved={onSaved} onToast={onToast} />}
          {tab === 'delivery' && <DeliveryRates settings={settings} onSaved={onSaved} onToast={onToast} />}
          {tab === 'handoff' && <Handoff settings={settings} onSaved={onSaved} onToast={onToast} />}
          {tab === 'shop' && <Shop settings={settings} onSaved={onSaved} onToast={onToast} />}
          {tab === 'agent' && <Agent settings={settings} onSaved={onSaved} onToast={onToast} />}
          {tab === 'knowledge' && <Knowledge onToast={onToast} />}
        </>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}
