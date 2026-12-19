import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { gsap, useGsap } from '../../lib/useGsap'

export function Cta() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    gsap.from('.cta-card', {
      scale: 0.92, y: 50, opacity: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: root.current, start: 'top 80%' },
    })
    gsap.from('.cta-in > *', {
      y: 24, opacity: 0, duration: 0.7, stagger: 0.12, delay: 0.3, ease: 'power3.out',
      scrollTrigger: { trigger: root.current, start: 'top 80%' },
    })
    gsap.to('.cta-glow', { x: 60, y: -30, duration: 7, repeat: -1, yoyo: true, ease: 'sine.inOut' })
  })

  return (
    <section ref={root} className="bg-slate-50 px-4 pb-24 sm:px-6">
      <div className="cta-card relative isolate mx-auto max-w-6xl overflow-hidden rounded-3xl bg-slate-950 px-6 py-20 text-center">
        <div className="cta-glow absolute -top-20 left-1/3 -z-10 h-80 w-80 rounded-full bg-brand-500/40 blur-[100px]" />
        <div className="absolute -bottom-24 right-1/4 -z-10 h-72 w-72 rounded-full bg-emerald-300/15 blur-[100px]" />
        <div className="cta-in mx-auto max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">Let your shop sell while you sleep.</h2>
          <p className="mt-4 text-lg text-white/65">Set up in minutes. No technical skills needed.</p>
          <Link to="/signup" className="mt-9 inline-block rounded-xl bg-brand-500 px-8 py-4 font-semibold text-white shadow-xl shadow-brand-500/30 transition hover:-translate-y-0.5 hover:bg-brand-400">
            Create your account
          </Link>
        </div>
      </div>
    </section>
  )
}
