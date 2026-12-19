import { useEffect, useRef } from 'react'
import { gsap } from '../../lib/useGsap'

// Animates a number from 0 up to `value` by writing straight to the DOM node,
// so React doesn't re-render on every frame. The final value is always rendered
// as the initial text, which is what reduced-motion users and screen readers get.
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const counter = { n: 0 }
    const tween = gsap.to(counter, {
      n: value,
      duration: 1.2,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = format(Math.round(counter.n))
      },
      onComplete: () => {
        el.textContent = format(value)
      },
    })
    return () => {
      tween.kill()
      el.textContent = format(value)
    }
    // restart only when the target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return <span ref={ref}>{format(value)}</span>
}

