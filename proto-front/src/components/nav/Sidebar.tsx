import { Link } from 'react-router-dom'
import { NavList } from './NavList'
import { UserFooter } from './UserFooter'

// Desktop only. A slim icon rail that expands over the content on hover or keyboard focus.
export function Sidebar() {
  return (
    <aside
      aria-label="Main navigation"
      className="group fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col overflow-hidden border-r border-white/10 bg-brand-900/85 text-white shadow-2xl shadow-black/20 backdrop-blur-xl transition-[width] duration-300 ease-out hover:w-64 focus-within:w-64 md:flex"
    >
      <div className="pointer-events-none absolute -left-10 top-10 h-48 w-48 rounded-full bg-brand-500/25 blur-3xl" />

      <Link to="/app" title="Ventord" className="relative flex h-16 shrink-0 items-center gap-4 overflow-hidden whitespace-nowrap px-[18px] outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500 shadow-lg shadow-brand-500/40">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
        </span>
        <span className="text-xl font-bold opacity-0 transition duration-300 group-hover:opacity-100 group-focus-within:opacity-100">Ventord</span>
      </Link>

      <nav className="relative flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <NavList collapsible />
      </nav>

      <div className="relative">
        <UserFooter collapsible />
      </div>
    </aside>
  )
}
