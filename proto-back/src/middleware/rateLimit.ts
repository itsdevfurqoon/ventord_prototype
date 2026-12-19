import type { Request, Response, NextFunction } from 'express'

type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

// Simple in-memory fixed-window limiter for public endpoints.
export function rateLimit(opts: { windowMs: number; max: number; key?: (req: Request) => string }) {
  const { windowMs, max, key } = opts
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    const id = (key ? key(req) : req.ip || req.socket.remoteAddress || 'unknown') + ':' + req.baseUrl + req.path
    const b = buckets.get(id)
    if (!b || b.resetAt <= now) {
      buckets.set(id, { count: 1, resetAt: now + windowMs })
      return next()
    }
    b.count += 1
    if (b.count > max) {
      const retry = Math.max(1, Math.ceil((b.resetAt - now) / 1000))
      res.set('Retry-After', String(retry))
      res.status(429).json({ error: 'Too many requests. Please try again in a moment.' })
      return
    }
    next()
  }
}
