import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/icons'
import { ErrorState, Skeleton } from '../components/ui'
import { Toast } from '../components/Toast'
import { deliveriesApi, deliveryAreasApi, settingsApi, type DeliveryArea, type ShopSettings } from '../lib/laneAApi'
import { useAsync } from '../lib/useAsync'
import type { Order } from '../lib/api'
import { Areas } from './delivery/Areas'
import { Deliveries } from './delivery/Deliveries'

type Tab = 'deliveries' | 'areas'

export function DeliveryPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('deliveries')
  const [toast, setToast] = useState<string | null>(null)
  const onToast = useCallback((message: string) => setToast(message), [])
  const deliveries = useAsync(() => deliveriesApi.list())
  const areas = useAsync(() => deliveryAreasApi.list())
  const config = useAsync(() => settingsApi.get())

  const orders = deliveries.data?.deliveries ?? []
  const areaRows = areas.data?.areas ?? []
  const settings = config.data?.settings ?? null
  const loading = (deliveries.loading && !deliveries.data) || (tab === 'areas' && areas.loading && !areas.data) || (tab === 'areas' && config.loading && !config.data)
  const error = deliveries.error || (tab === 'areas' ? areas.error || config.error : '')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Delivery</h1>
        <p className="mt-1 text-slate-500">Dispatch paid orders and manage the areas you deliver to.</p>
      </div>

      <nav aria-label="Delivery sections" className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {([{ id: 'deliveries', label: 'Deliveries', icon: 'truck' }, { id: 'areas', label: 'Areas and fees', icon: 'pin' }] as const).map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-current={tab === item.id ? 'page' : undefined} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${tab === item.id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Icon name={item.icon} className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="space-y-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => { deliveries.reload(); areas.reload(); config.reload() }} />
      ) : tab === 'deliveries' ? (
        <Deliveries
          orders={orders}
          onChanged={(order: Order) => deliveries.setData({ deliveries: orders.map((o) => o.id === order.id ? order : o) })}
          onToast={onToast}
          onOpenConversation={(order) => { if (order.conversation_id) navigate(`/app/inbox?conversation=${order.conversation_id}`) }}
        />
      ) : settings ? (
        <Areas
          areas={areaRows}
          settings={settings}
          onAreas={(next: DeliveryArea[]) => areas.setData({ areas: next })}
          onSettings={(next: ShopSettings) => config.setData({ settings: next })}
          onToast={onToast}
        />
      ) : (
        <ErrorState message="Could not load delivery settings." onRetry={config.reload} />
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}
