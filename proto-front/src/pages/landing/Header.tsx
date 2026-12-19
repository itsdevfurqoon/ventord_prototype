import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { APP_NAME } from '../../lib/brand'

const LINKS = [
  { href: '#proof', label: 'In the news' },
  { href: '#problem', label: 'Why ' + APP_NAME },
  { href: '#how', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
]

// Floating glass header. Becomes more opaque after scrolling; hamburger menu on mobile.
export function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6">
      <div className={`glass mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl px-4 transition-colors duration-300 ${scrolled ? 'bg-slate-950/70' : ''}`}>
        <Link to="/" className="flex items-center gap-2 font-bold text-white">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 shadow-lg shadow-brand-500/40">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
            </svg>
          </span>
          {APP_NAME}
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-white/75 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition hover:text-white">{l.label}</a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10">Log in</Link>
          <Link to="/signup" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:scale-105">Get started</Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle menu"
          className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10 md:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {open && (
        <div className="glass animate-rise mx-auto mt-2 max-w-6xl rounded-2xl bg-slate-950/85 p-4 md:hidden">
          <nav className="flex flex-col gap-1 text-white">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-medium hover:bg-white/10">{l.label}</a>
            ))}
            <Link to="/login" className="rounded-lg px-3 py-3 font-medium hover:bg-white/10">Log in</Link>
            <Link to="/signup" className="mt-2 rounded-xl bg-white px-4 py-3 text-center font-semibold text-slate-900">Get started</Link>
          </nav>
        </div>
      )}
    </header>
  )
}
