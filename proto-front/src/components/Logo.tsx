import { Link } from 'react-router-dom'
import { APP_NAME } from '../lib/brand'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2 font-bold tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          <path d="M9 10h6M9 14h4" />
        </svg>
      </span>
      <span className={`text-xl ${light ? 'text-white' : 'text-slate-900'}`}>{APP_NAME}</span>
    </Link>
  )
}
