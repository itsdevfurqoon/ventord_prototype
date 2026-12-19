import { useRef } from 'react'
import { gsap, useGsap } from '../../lib/useGsap'

const STEPS = [
  { n: '01', title: 'Set up your shop', body: 'Add your business name, logo, hours and pick your assistant’s name and tone. It takes a few minutes.' },
  { n: '02', title: 'Add your products', body: 'List what you sell with price and stock. This is the only source the assistant is allowed to quote.' },
  { n: '03', title: 'Customers chat', body: 'The assistant answers in English, Pidgin or Yoruba and checks your stock before it replies.' },
  { n: '04', title: 'You close the sale', body: 'Orders arrive with the items and delivery area ready. You confirm and deliver.' },
]

export function HowItWorks() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    gsap.from('.how-head > *', {
      y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '.how-head', start: 'top 85%' },
    })
    // The connecting line draws itself as you scroll through the steps
    gsap.fromTo('.how-line', { scaleY: 0 }, {
      scaleY: 1, ease: 'none', transformOrigin: 'top',
      scrollTrigger: { trigger: '.how-list', start: 'top 70%', end: 'bottom 70%', scrub: true },
    })
    gsap.utils.toArray<HTMLElement>('.how-step').forEach((el) => {
      gsap.from(el, {
        x: 50, opacity: 0, duration: 0.8, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%' },
      })
    })
  })

  return (
    <section ref={root} id="how" className="bg-white px-6 py-24">
      <div className="mx-auto max-w-4xl">
        <div className="how-head">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">How it works</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">From signup to first sale in four steps.</h2>
        </div>

        <div className="how-list relative mt-14 pl-12 sm:pl-16">
          <div className="absolute bottom-4 left-[19px] top-4 w-0.5 bg-slate-200 sm:left-[27px]" />
          <div className="how-line absolute bottom-4 left-[19px] top-4 w-0.5 bg-brand-500 sm:left-[27px]" />
          <div className="space-y-12">
            {STEPS.map((s) => (
              <div key={s.n} className="how-step relative">
                <span className="absolute -left-12 top-0 grid h-10 w-10 place-items-center rounded-full bg-slate-950 font-mono text-xs font-bold text-brand-300 ring-4 ring-white sm:-left-16 sm:h-14 sm:w-14 sm:text-sm">
                  {s.n}
                </span>
                <h3 className="text-xl font-bold text-slate-900">{s.title}</h3>
                <p className="mt-2 max-w-xl text-slate-600">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
