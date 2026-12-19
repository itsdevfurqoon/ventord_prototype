import path from 'node:path'
import { config } from 'dotenv'
import { z } from 'zod'

// Always load proto-back/.env, whichever folder the server is started from.
config({ path: path.resolve(import.meta.dirname, '../.env') })

const schema = z.object({
  NODE_ENV: z.string().optional().default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  // Comma-separated list of allowed browser origins
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  // Where confirmation emails send the user back to
  FRONTEND_URL: z.url().default('http://localhost:5173'),
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  AI_API_KEY: z.string().min(1),
  AI_BASE_URL: z.url(),
  AI_MODEL: z.string().min(1),
  AI_MODEL_FALLBACK: z.string().min(1),

  // WhatsApp Cloud API (optional until you connect WhatsApp)
  WHATSAPP_TOKEN: z.string().optional().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(''),
  WHATSAPP_APP_SECRET: z.string().optional().default(''),
  WHATSAPP_API_VERSION: z.string().min(1).default('v22.0'),
  // Optional: pin incoming WhatsApp messages to a specific business (UUID). If empty, the single business is used.
  WHATSAPP_BUSINESS_ID: z.string().optional().default(''),

  // Monnify (sandbox). Leave empty to fall back to bank details.
  MONNIFY_API_KEY: z.string().optional().default(''),
  MONNIFY_SECRET_KEY: z.string().optional().default(''),
  MONNIFY_CONTRACT_CODE: z.string().optional().default(''),
  MONNIFY_BASE_URL: z.string().url().optional().default('https://sandbox.monnify.com'),
  MONNIFY_WEBHOOK_SECRET: z.string().optional().default(''),
  // Sandbox webhooks are unsigned; set true in live to enforce verification when implemented.
  MONNIFY_VERIFY_SIGNATURE: z.string().optional().default('false'),

  // Terminal Africa (rates only). Do not book shipments.
  TERMINAL_AFRICA_URL: z.string().optional().default(''),
  TERMINAL_AFRICA_BASE_URL: z.string().optional().default(''),
  TERMINAL_AFRICA_SECRET_KEY: z.string().optional().default(''),

  // Optional storefront base URL override (defaults to FRONTEND_URL)
  STORE_BASE_URL: z.string().optional().default(''),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  // Print variable names only, never their values.
  const names = [...new Set(parsed.error.issues.map((i) => i.path.join('.')))]
  console.error(`Missing or invalid environment variables in proto-back/.env: ${names.join(', ')}`)
  process.exit(1)
}

const data = parsed.data
export const env = {
  ...data,
  // accept either name
  TERMINAL_AFRICA_URL: data.TERMINAL_AFRICA_URL || data.TERMINAL_AFRICA_BASE_URL,
  TERMINAL_AFRICA_BASE_URL: data.TERMINAL_AFRICA_BASE_URL || data.TERMINAL_AFRICA_URL,
  STORE_BASE_URL: data.STORE_BASE_URL || data.FRONTEND_URL,
}
