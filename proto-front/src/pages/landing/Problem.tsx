import { useRef } from 'react'
import { gsap, useGsap } from '../../lib/useGsap'

const PAIRS = [
  {
    pain: 'Replying “how much?” all day',
    painBody: 'You answer the same price questions again and again, and lose hours that should go to selling.',
    fix: 'Instant answers, 24/7',
    fixBody: 'Ventord replies in seconds with the real price, so you can focus on your business.',
  },
  {
    pain: 'Missed sales at night',
    painBody: 'Customers message after closing, get no reply and buy from someone else.',
    fix: 'Never miss a customer',
    fixBody: 'The assistant stays online while you rest and keeps every chat warm until morning.',
  },
  {
    pain: 'Wrong prices and “is it available?”',
    painBody: 'Stock changes fast. One wrong price or sold-out item costs you trust and money.',
    fix: 'Real prices, real stock',
    fixBody: 'Every price and stock count is read from your product list. Nothing is ever guessed.',
  },
  {
    pain: 'Language gaps with customers',
    painBody: 'Some customers write Yoruba, some Pidgin, some English, and replies feel stiff.',
    fix: 'Speaks their language',
    fixBody: 'Ventord matches English, Pidgin or Yoruba, so every customer feels understood.',
  },
]

export function Problem() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    gsap.from('.prob-head > *', {
      y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '.prob-head', start: 'top 85%' },
    })
    gsap.utils.toArray<HTMLElement>('.pair').forEach((pair) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: pair, start: 'top 85%' }, defaults: { ease: 'power3.out' } })
      tl.from(pair.querySelector('.pain'), { x: -60, opacity: 0, duration: 0.8 })
        .from(pair.querySelector('.arrow'), { scale: 0, rotate: -90, duration: 0.5, ease: 'back.out(2)' }, '-=0.4')
        .from(pair.querySelector('.fix'), { x: 60, opacity: 0, duration: 0.8 }, '-=0.5')
    })
  })

  return (
    <section ref={root} id="problem" className="relative overflow-hidden bg-gradient-to-b from-white to-brand-50 px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <div className="prob-head max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">The problem and the fix</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Running a shop is hard enough. Chat shouldn’t be.
          </h2>
        </div>

        <div className="mt-14 space-y-5">
          {PAIRS.map((p) => (
            <div key={p.pain} className="pair grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr]">
              <div className="pain rounded-2xl border border-rose-200 bg-rose-50/70 p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-500">The problem</p>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{p.pain}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.painBody}</p>
              </div>
              <div className="arrow hidden place-items-center md:grid">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/30">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
                </span>
              </div>
              <div className="fix glass-light rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/20">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">With Ventord</p>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{p.fix}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.fixBody}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
