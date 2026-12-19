import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { gsap, useGsap } from '../../lib/useGsap'
import { ProductMock } from './ProductMock'

export function Hero() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    tl.from('.h-line', { yPercent: 115, duration: 1, stagger: 0.14, ease: 'power4.out' })
      .from('.h-fade', { y: 24, opacity: 0, duration: 0.7, stagger: 0.12 }, '-=0.5')
      .from('.mock', { y: 90, opacity: 0, rotateX: 16, transformOrigin: '50% 100%', duration: 1.3 }, '-=0.5')
      .from('.mock-step', { y: 14, opacity: 0, duration: 0.5, stagger: 0.55 }, '-=0.4')

    // Slow drifting glows behind the content
    gsap.to('.glow-a', { x: 80, y: -40, duration: 9, repeat: -1, yoyo: true, ease: 'sine.inOut' })
    gsap.to('.glow-b', { x: -70, y: 50, duration: 11, repeat: -1, yoyo: true, ease: 'sine.inOut' })

    // Parallax: the product screen drifts up slightly as you scroll away
    gsap.to('.mock', {
      y: -50,
      ease: 'none',
      scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
    })
  })

  return (
    <section ref={root} className="relative isolate overflow-hidden bg-slate-950 px-6 pb-24 pt-36 text-center sm:pt-44">
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
      <div className="glow-a absolute -top-24 left-1/4 -z-10 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-[120px]" />
      <div className="glow-b absolute right-1/4 top-40 -z-10 h-96 w-96 rounded-full bg-emerald-300/10 blur-[120px]" />

      <h1 className="mx-auto max-w-4xl text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
        <span className="block overflow-hidden pb-2"><span className="h-line block">Sell on chat,</span></span>
        <span className="block overflow-hidden pb-2"><span className="h-line text-gradient block">without the guesswork.</span></span>
      </h1>

      <p className="h-fade mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-white/65">
        Ventord is the AI sales assistant for Nigerian vendors. It replies in English, Pidgin and Yoruba, using your real prices and real stock.
      </p>

      <div className="h-fade mt-9 flex flex-wrap justify-center gap-3">
        <Link to="/signup" className="rounded-xl bg-brand-500 px-7 py-3.5 font-semibold text-white shadow-xl shadow-brand-500/30 transition hover:-translate-y-0.5 hover:bg-brand-400">
          Start free
        </Link>
        <a href="#how" className="glass rounded-xl px-7 py-3.5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/20">
          See how it works
        </a>
      </div>

      <div className="mt-16 [perspective:1400px]">
        <ProductMock />
      </div>
    </section>
  )
}
