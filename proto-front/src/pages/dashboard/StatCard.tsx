import { Icon, type IconName } from '../../components/icons'
import { CountUp } from './CountUp'

type Tone = 'green' | 'blue' | 'amber' | 'violet'

const TONES: Record<Tone, { icon: string; glow: string }> = {
  green: { icon: 'bg-brand-100 text-brand-700', glow: 'bg-brand-400/20' },
  blue: { icon: 'bg-sky-100 text-sky-700', glow: 'bg-sky-400/20' },
  amber: { icon: 'bg-amber-100 text-amber-700', glow: 'bg-amber-400/20' },
  violet: { icon: 'bg-violet-100 text-violet-700', glow: 'bg-violet-400/20' },
}

type Props = {
  label: string
  value: number
  format: (n: number) => string
  icon: IconName
  tone: Tone
  note: string
  alert?: boolean
}

export function StatCard({ label, value, format, icon, tone, note, alert = false }: Props) {
  const t = TONES[tone]
  return (
    <div className="stat-card group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/70">
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition duration-500 group-hover:scale-150 ${t.glow}`} />
      <div className="relative flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`grid h-10 w-10 place-items-center rounded-xl ${t.icon}`}>
          <Icon name={icon} />
        </span>
      </div>
      <p className="relative mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
        <CountUp value={value} format={format} />
      </p>
      <p className={`relative mt-1 text-sm ${alert ? 'font-medium text-amber-600' : 'text-slate-500'}`}>{note}</p>
    </div>
  )
}
