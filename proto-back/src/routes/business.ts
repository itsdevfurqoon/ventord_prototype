import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { HttpError, parse } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'
import { requireAuth, type AuthedRequest } from '../middleware/auth.js'

export const businessRouter = Router()

const BUCKET = 'business-assets'
const MAX_BYTES = 2 * 1024 * 1024
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 2 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype in EXT) return cb(null, true)
    cb(new HttpError(400, 'Images must be PNG, JPG or WebP.'))
  },
})

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM times.')

// Mirrors what the setup wizard sends in the `data` field.
const setupData = z.object({
  name: z.string().trim().min(1, 'Enter your business name.').max(100),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, 'Enter a valid phone number.'),
  niches: z.array(z.enum(['Fashion', 'Beauty', 'Other'])).min(1, 'Pick at least one thing you sell.'),
  address: z.string().trim().max(200).default(''),
  hours: z
    .array(z.object({ day: z.string().min(1).max(20), open: z.boolean(), from: time, to: time }))
    .max(7),
  assistantName: z.string().trim().min(1, 'Give your assistant a name.').max(50),
  tone: z.enum(['friendly', 'professional', 'playful']),
})

async function uploadImage(file: Express.Multer.File, userId: string, name: string): Promise<string> {
  const ext = EXT[file.mimetype]
  const path = `${userId}/${name}.${ext}`
  const { error } = await admin.storage.from(BUCKET).upload(path, file.buffer, {
    contentType: file.mimetype,
    upsert: true,
  })
  if (error) throw new HttpError(500, 'Could not upload your image. Please try again.')
  // Query string busts the browser cache when the image is replaced.
  return `${admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
}

businessRouter.put(
  '/setup',
  requireAuth,
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'assistantImage', maxCount: 1 },
  ]),
  async (req, res) => {
    const user = (req as AuthedRequest).user

    let raw: unknown
    try {
      raw = JSON.parse(typeof req.body?.data === 'string' ? req.body.data : '')
    } catch {
      throw new HttpError(400, 'Setup details are missing or malformed.')
    }
    const data = parse(setupData, raw)

    const files = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>
    const logo = files.logo?.[0]
    const assistantImage = files.assistantImage?.[0]

    // Only overwrite an image column when a new file was actually sent.
    const images: { logo_url?: string; assistant_image_url?: string } = {}
    if (logo) images.logo_url = await uploadImage(logo, user.id, 'logo')
    if (assistantImage) images.assistant_image_url = await uploadImage(assistantImage, user.id, 'assistant')

    const { error } = await admin.from('businesses').upsert(
      {
        owner_id: user.id,
        name: data.name,
        phone: data.phone,
        niches: data.niches,
        address: data.address || null,
        hours: data.hours,
        assistant_name: data.assistantName,
        tone: data.tone,
        ...images,
      },
      { onConflict: 'owner_id' },
    )
    if (error) throw new HttpError(500, 'Could not save your setup. Please try again.')

    res.json({ message: 'Setup saved.' })
  },
)
