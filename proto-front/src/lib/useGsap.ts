import { useLayoutEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export { gsap, ScrollTrigger }

// Runs `setup` inside a gsap.context scoped to `scope`, so selectors only match
// inside that element and everything is cleaned up on unmount.
// Skipped entirely when the user prefers reduced motion (content stays visible).
// Re-runs when any value in `deps` changes (default: once on mount).
export function useGsap(scope: RefObject<HTMLElement | null>, setup: () => void, deps: unknown[] = []) {
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = scope.current
    if (!el) return
    const ctx = gsap.context(setup, el)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
