import { useRef, useState } from 'react'
import { gsap, useGsap } from '../../lib/useGsap'

const FAQS = [
  { q: 'Which languages does the assistant speak?', a: 'English, Pidgin and Yoruba. It replies in the same language the customer writes in.' },
  { q: 'Can it make up a price or a stock count?', a: 'No. Prices and stock are read from your product list through lookups, and the assistant is told never to guess. You can see each lookup it made.' },
  { q: 'Will customers see my floor price?', a: 'No. The floor price stays in your account and is never sent to the assistant or to customers.' },
  { q: 'How long does setup take?', a: 'A few minutes. You add your business details, name your assistant, then add your products.' },
  { q: 'What if the assistant can’t help?', a: 'Conversations can be marked for a human to take over, with a reason, so you can step in and finish the sale.' },
  { q: 'What do I need to start?', a: 'Just an email address. You confirm it by email, then follow the setup steps.' },
]

export function Faq() {
  const root = useRef<HTMLElement>(null)
  const [open, setOpen] = useState<number | null>(0)

  useGsap(root, () => {
    gsap.from('.faq-head > *', {
      y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '.faq-head', start: 'top 85%' },
    })
    gsap.from('.faq-item', {
      y: 30, opacity: 0, duration: 0.7, stagger: 0.09, ease: 'power3.out',
      scrollTrigger: { trigger: '.faq-list', start: 'top 85%' },
    })
  })

  return (
    <section ref={root} id="faq" className="bg-slate-50 px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <div className="faq-head text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">FAQ</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Questions vendors ask us</h2>
        </div>

        <div className="faq-list mt-12 space-y-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i
            return (
              <div key={f.q} className="faq-item overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${i}`}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-slate-900"
                  >
                    {f.q}
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`} aria-hidden="true">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                    </span>
                  </button>
                </h3>
                {/* grid-rows trick animates height without measuring it */}
                <div id={`faq-panel-${i}`} role="region" className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className="overflow-hidden">
                    <p className="px-6 pb-5 leading-relaxed text-slate-600">{f.a}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
