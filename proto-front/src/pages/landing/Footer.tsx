import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { APP_NAME } from '../../lib/brand'
import { gsap, useGsap } from '../../lib/useGsap'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'In the news', href: '#proof' },
      { label: 'Why ' + APP_NAME, href: '#problem' },
      { label: 'How it works', href: '#how' },
      { label: 'FAQ', href: '#faq' },
    ],
  },
]

export function Footer() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    // The giant wordmark rises letter by letter when the footer scrolls into view
    gsap.from('.brand-letter', {
      yPercent: 110, opacity: 0, duration: 1, stagger: 0.07, ease: 'power4.out',
      scrollTrigger: { trigger: '.brand-word', start: 'top 95%' },
    })
    gsap.from('.foot-col', {
      y: 24, opacity: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: root.current, start: 'top 85%' },
    })
  })

  return (
    <footer ref={root} className="overflow-hidden bg-slate-950 text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 pt-16 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="foot-col max-w-sm">
          <p className="text-lg font-bold">{APP_NAME}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            The AI sales assistant for Nigerian vendors. Real prices, real stock, in English, Pidgin and Yoruba.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title} className="foot-col">
            <p className="text-sm font-semibold text-white/80">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/55">
              {c.links.map((l) => (
                <li key={l.href}><a href={l.href} className="transition hover:text-white">{l.label}</a></li>
              ))}
            </ul>
          </div>
        ))}
        <div className="foot-col">
          <p className="text-sm font-semibold text-white/80">Account</p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/55">
            <li><Link to="/login" className="transition hover:text-white">Log in</Link></li>
            <li><Link to="/signup" className="transition hover:text-white">Create account</Link></li>
          </ul>
        </div>
      </div>

      {/* Oversized wordmark spanning the full width, sitting under the links */}
      <div className="brand-word mt-12 select-none overflow-hidden px-2 text-center" aria-hidden="true">
        <p className="flex justify-center font-extrabold uppercase leading-[0.8] tracking-tighter text-white/[0.07] text-[clamp(4rem,19vw,17rem)]">
          {APP_NAME.split('').map((ch, i) => (
            <span key={i} className="overflow-hidden pb-[0.08em]"><span className="brand-letter inline-block">{ch}</span></span>
          ))}
        </p>
      </div>

      <div className="border-t border-white/10 px-6 py-6 text-center text-sm text-white/40">
        © {new Date().getFullYear()} {APP_NAME}. Made in Ilorin.
      </div>
    </footer>
  )
}
