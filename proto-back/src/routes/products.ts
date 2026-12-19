import { Router } from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { getBusinessId } from '../lib/business.js'
import { HttpError, parse } from '../lib/errors.js'
import { admin } from '../agent/supabase.js'
import { requireAuth, userIdOf } from '../middleware/auth.js'

export const productsRouter: Router = Router()
productsRouter.use(requireAuth)

const NICHES = ['fashion', 'beauty', 'other'] as const
const COLUMNS = 'id, name, niche, description, price, floor_price, stock, image_url, active, created_at, updated_at'
const BUCKET = 'business-assets'
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype in IMAGE_TYPES) return cb(null, true)
    cb(new HttpError(400, 'Images must be PNG, JPG or WebP.'))
  },
})

const money = (label: string) =>
  z.number(`${label} must be a number.`).int(`${label} must be a whole number.`).min(0, `${label} cannot be negative.`).max(100_000_000, `${label} is too large.`)

const productBody = z
  .object({
    name: z.string().trim().min(1, 'Enter a product name.').max(120, 'Name is too long.'),
    niche: z.enum(NICHES, 'Pick a category.'),
    description: z.string().trim().max(500, 'Description is too long.').optional().default(''),
    price: money('Price').min(1, 'Price must be more than 0.'),
    floor_price: money('Floor price'),
    stock: money('Stock').max(1_000_000, 'Stock is too large.'),
    active: z.boolean().optional().default(true),
    // Used by "duplicate" and "remove image" in the admin UI. A file still takes precedence.
    image_url: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((p) => p.floor_price <= p.price, { message: 'Floor price cannot be higher than the price.', path: ['floor_price'] })

const idParam = z.object({ id: z.uuid('Invalid product id.') })

type Row = {
  id: string
  name: string
  niche: string | null
  description: string | null
  price: number
  floor_price: number
  stock: number
  image_url: string | null
  active: boolean
  created_at: string | null
  updated_at: string | null
}

// Rows created before categories existed may have a missing or unknown niche.
const toProduct = (r: Row) => ({
  ...r,
  niche: (NICHES as readonly string[]).includes(r.niche ?? '') ? r.niche : 'other',
})

function productData(body: unknown): unknown {
  if (!body || typeof body !== 'object' || !('data' in body) || typeof body.data !== 'string') return body
  try {
    return JSON.parse(body.data) as unknown
  } catch {
    throw new HttpError(400, 'Product details are missing or malformed.')
  }
}

async function uploadProductImage(file: Express.Multer.File, businessId: string): Promise<string> {
  const extension = IMAGE_TYPES[file.mimetype]
  if (!extension) throw new HttpError(400, 'Images must be PNG, JPG or WebP.')
  const path = `${businessId}/products/${randomUUID()}.${extension}`
  const { error } = await admin.storage.from(BUCKET).upload(path, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  })
  if (error) throw new HttpError(500, 'Could not upload the product image. Please try again.')
  return admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

productsRouter.get('/', async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const { data, error } = await admin.from('products').select(COLUMNS).eq('business_id', businessId).order('name').limit(1000)
  if (error) throw new HttpError(500, 'Could not load your products.')
  res.json({ products: (data as Row[]).map(toProduct) })
})

productsRouter.post('/', imageUpload.single('image'), async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const body = parse(productBody, productData(req.body))
  const { image_url: requestedImage, ...fields } = body
  const image_url = req.file ? await uploadProductImage(req.file, businessId) : (requestedImage ?? null)
  const { data, error } = await admin.from('products').insert({ ...fields, image_url, business_id: businessId }).select(COLUMNS).single()
  if (error) throw new HttpError(500, 'Could not add the product. Please try again.')
  res.status(201).json({ product: toProduct(data as Row) })
})

productsRouter.put('/:id', imageUpload.single('image'), async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const { id } = parse(idParam, req.params)
  const body = parse(productBody, productData(req.body))
  const { image_url: requestedImage, ...fields } = body
  const image_url = req.file ? await uploadProductImage(req.file, businessId) : requestedImage
  const { data, error } = await admin
    .from('products')
    .update({ ...fields, ...(image_url !== undefined ? { image_url } : {}) })
    .eq('id', id)
    .eq('business_id', businessId)
    .select(COLUMNS)
    .maybeSingle()
  if (error) throw new HttpError(500, 'Could not update the product. Please try again.')
  if (!data) throw new HttpError(404, 'Product not found.')
  res.json({ product: toProduct(data as Row) })
})

productsRouter.delete('/:id', async (req, res) => {
  const businessId = await getBusinessId(userIdOf(req))
  const { id } = parse(idParam, req.params)
  const { data, error } = await admin.from('products').delete().eq('id', id).eq('business_id', businessId).select('id')
  if (error) throw new HttpError(500, 'Could not delete the product. Please try again.')
  if (!data || data.length === 0) throw new HttpError(404, 'Product not found.')
  res.json({ message: 'Product deleted.' })
})
