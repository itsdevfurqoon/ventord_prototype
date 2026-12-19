import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ErrorState, PageHeader, Skeleton } from '../components/ui'
import { dashboardApi } from '../lib/api'
import { formatCompactNaira } from '../lib/format'
import { gsap, useGsap } from '../lib/useGsap'
import { useAsync } from '../lib/useAsync'
import { LowStock, RecentOrders } from './dashboard/Panels'
import { SalesChart } from './dashboard/SalesChart'
import { StatCard } from './dashboard/StatCard'

const int = (n: number) => n.toLocaleString('en-NG')
const loadMetrics = () => dashboardApi.metrics()

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Loading() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
      </div>
      <Skeleton className="h-80" />
      <div className="grid gap-6 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useAsync(loadMetrics)
  const root = useRef<HTMLDivElement>(null)

  // Cards and panels slide up one after another once the data has arrived.
  useGsap(root, () => {
    if (!data) return
    const targets = gsap.utils.toArray<HTMLElement>('.stat-card, .panel')
    if (!targets.length) return
    gsap.fromTo(targets, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.65, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity,visibility' })
  }, [data])

  const first = user?.name?.split(' ')[0]

  return (
    <div ref={root} className="space-y-8">
      <PageHeader
        title={`${greeting()}${first ? `, ${first}` : ''}`}
        subtitle="Here's how your shop is doing."
        action={
          <Link to="/app/products" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700">
            Manage products
          </Link>
        }
      />

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error || 'No data.'} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Paid revenue" value={data.orders.revenue} format={formatCompactNaira} icon="naira" tone="green" note={`${formatCompactNaira(data.orders.last7Revenue)} in the last 7 days`} />
            <StatCard label="Orders" value={data.orders.total} format={int} icon="cart" tone="blue" note={`${data.orders.pending} to deliver · ${data.orders.unpaid} unpaid`} alert={data.orders.pending + data.orders.unpaid > 0} />
            <StatCard label="Conversations" value={data.conversations.total} format={int} icon="chat" tone="violet" note={data.conversations.needsHuman > 0 ? `${data.conversations.needsHuman} need you` : `${data.conversations.last7} in the last 7 days`} alert={data.conversations.needsHuman > 0} />
            <StatCard label="Products" value={data.products.total} format={int} icon="box" tone="amber" note={data.products.outOfStock + data.products.lowStock > 0 ? `${data.products.outOfStock} out, ${data.products.lowStock} running low` : `${formatCompactNaira(data.products.inventoryValue)} in stock`} alert={data.products.outOfStock + data.products.lowStock > 0} />
          </div>

          <div className="panel"><SalesChart series={data.series} /></div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="panel"><RecentOrders orders={data.recentOrders} /></div>
            <div className="panel"><LowStock items={data.lowStockItems} /></div>
          </div>
        </>
      )}
    </div>
  )
}
