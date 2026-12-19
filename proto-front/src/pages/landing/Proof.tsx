import { useRef } from 'react'
import { gsap, useGsap } from '../../lib/useGsap'

// Real headlines found via Google News (December 2026). Only the headline, source and date
// are shown; article text was not available to read, so no claims or numbers are quoted.
const ARTICLES = [
  {
    title: 'As WhatsApp messaging costs change, Nigerian businesses look for smarter ways to manage customer conversations',
    source: 'Business News Nigeria',
    date: 'Oct 18, 2026',
  },
  {
    title: 'Shield Pay: OPay wants to transform escrow services. Can it deliver?',
    source: 'Techpoint Africa',
    date: 'Nov 26, 2026',
  },
  {
    title: 'The Nigerian startup offering access to AI over old feature phones',
    source: 'How we made it in Africa',
    date: 'Dec 2, 2026',
  },
]

const searchUrl = (title: string) => `https://news.google.com/search?q=${encodeURIComponent(title)}&hl=en-NG&gl=NG&ceid=NG:en`

export function Proof() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    gsap.from('.proof-head > *', {
      y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '.proof-head', start: 'top 85%' },
    })
    gsap.from('.proof-card', {
      y: 60, opacity: 0, duration: 0.9, stagger: 0.15, ease: 'power3.out',
      scrollTrigger: { trigger: '.proof-grid', start: 'top 82%' },
    })
  })

  return (
    <section ref={root} id="proof" className="relative overflow-hidden bg-slate-950 px-6 py-24">
      <div className="absolute left-1/2 top-0 -z-0 h-64 w-[40rem] -translate-x-1/2 rounded-full bg-brand-500/10 blur-[110px]" />
      <div className="relative mx-auto max-w-6xl">
        <div className="proof-head max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-400">In the news</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Nigerian businesses are rethinking how they handle customer chats.
          </h2>
          <p className="mt-4 text-white/60">
            Recent headlines from Nigerian and African business press on customer chats, payments and AI. Tap one to read it.
          </p>
        </div>

        <div className="proof-grid mt-12 grid gap-5 md:grid-cols-3">
          {ARTICLES.map((a) => (
            <a
              key={a.title}
              href={searchUrl(a.title)}
              target="_blank"
              rel="noreferrer noopener"
              className="proof-card glass group flex flex-col justify-between rounded-2xl p-6 transition duration-300 hover:-translate-y-1.5 hover:bg-white/15"
            >
              <h3 className="text-lg font-semibold leading-snug text-white">{a.title}</h3>
              <p className="mt-8 flex items-center justify-between text-sm text-white/50">
                <span>{a.source} · {a.date}</span>
                <span className="text-brand-300 transition group-hover:translate-x-1" aria-hidden="true">→</span>
              </p>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
