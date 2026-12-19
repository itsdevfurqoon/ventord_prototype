import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'
import cron from 'node-cron'
import { env } from './env.js'
import { HttpError } from './lib/errors.js'

import { authRouter } from './routes/auth.js'
import { businessRouter } from './routes/business.js'
import { chatRouter } from './routes/chat.js'
import { dashboardRouter } from './routes/dashboard.js'
import { invoicesRouter } from './routes/invoices.js'
import { laneARouter, laneARootRouter } from './routes/laneA.js'
import { ordersRouter } from './routes/orders.js'
import { productsRouter } from './routes/products.js'
import { whatsappRouter } from './routes/whatsapp.js'
import { laneBRouter } from './routes/laneB.js'
import { webhooksRouter } from './routes/webhooks.js'
import { reportsRouter } from './routes/reports.js'
import { generateAndSaveDailyReport } from './services/reports.js'
import { shippingRouter } from './routes/shipping.js'

const app = express()

// Debug: confirm Render is passing the correct origin
console.log("CORS_ORIGIN =", env.CORS_ORIGIN)

/* ------------------------------------------------------------------
   GLOBAL CORS FIX — FULLY NOTATED
   ------------------------------------------------------------------
   1. app.options('*', cors()) MUST come first so Render never strips
      preflight headers.

   2. allowedHeaders: '*' is required because browsers send many
      automatic headers (Accept, X-Requested-With, Sec-Fetch-*).
      If ANY header is missing, the browser blocks the request
      before it reaches your server.

   3. origin supports multiple comma-separated origins from env.
------------------------------------------------------------------ */

app.options('*', cors())  // Handles ALL preflight requests globally

app.use(cors({
  origin: env.CORS_ORIGIN.split(',').map(o => o.trim()),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],

  // FIX: allow all headers the browser may send
  allowedHeaders: '*',

  credentials: true,
  preflightContinue: false,
  optionsSuccessStatus: 204
}))

// WhatsApp webhook needs raw body
app.use('/whatsapp', express.raw({ type: 'application/json', limit: '1mb' }), whatsappRouter)

// JSON parser for all other routes
app.use(express.json({ limit: '100kb' }))

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

// Routers
app.use('/auth', authRouter)
app.use('/business', businessRouter)
app.use('/chat', chatRouter)
app.use('/products', productsRouter)
app.use('/dashboard', dashboardRouter)
app.use('/orders', ordersRouter)
app.use('/invoices', invoicesRouter)
app.use('/lane-a', laneARouter)
app.use('/', laneARootRouter)
app.use('/', laneBRouter)
app.use('/webhooks', webhooksRouter)
app.use('/reports', reportsRouter)
app.use('/shipping', shippingRouter)

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found.' })
})

// Error handler
const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: err.message,
      ...(err.code ? { code: err.code } : {})
    })
    return
  }

  if (err && typeof err === 'object' && 'code' in err && err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'Image must be 2 MB or smaller.' })
    return
  }

  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON.' })
    return
  }

  console.error('Unhandled error:', err instanceof Error ? err.message : err)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
}

app.use(onError)

// Daily report at 20:00 Africa/Lagos
cron.schedule('0 20 * * *', async () => {
  try {
    const report = await generateAndSaveDailyReport()
    console.log(`[reports] daily report saved for ${report.date}`)
  } catch (e) {
    console.error('[reports] scheduled run failed:', e instanceof Error ? e.message : e)
  }
}, { timezone: 'Africa/Lagos' })

// Start server
app.listen(env.PORT, () => {
  console.log(`proto-back listening on http://localhost:${env.PORT}`)
})