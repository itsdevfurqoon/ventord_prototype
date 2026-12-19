import { useState, type FormEvent } from 'react'
import { Icon } from '../../components/icons'
import { ImageUpload } from '../../components/ImageUpload'
import { ApiError, productsApi, type Niche, type Product, type ProductInput } from '../../lib/api'

// Floor price is suggested at 80% of the price until the vendor edits it themselves.
const suggestFloor = (price: number) => Math.round((price * 0.8) / 100) * 100

type Props = {
  product: Product | null
  onSaved: (p: Product) => void
  onCancel: () => void
  onToast?: (message: string) => void
}

type Errors = Partial<Record<'name' | 'price' | 'floor' | 'stock', string>>

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function inputClass(hasError?: string) {
  return `block w-full rounded-xl border bg-white px-3.5 py-2.5 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-4 ${hasError ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'}`
}

function ErrorText({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600"><Icon name="alert" className="h-3.5 w-3.5" />{message}</p> : null
}

export function ProductForm({ product, onSaved, onCancel, onToast }: Props) {
  const [name, setName] = useState(product?.name ?? '')
  const [niche, setNiche] = useState<Niche>(product?.niche ?? 'other')
  const [description, setDescription] = useState(product?.description ?? '')
  const [price, setPrice] = useState(product ? String(product.price) : '')
  const [floor, setFloor] = useState(product ? String(product.floor_price) : '')
  const [floorTouched, setFloorTouched] = useState(Boolean(product))
  const [stock, setStock] = useState(product ? String(product.stock) : '')
  const [image, setImage] = useState<File | null>(null)
  const [removedImage, setRemovedImage] = useState(false)
  const [active, setActive] = useState(product?.active ?? true)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  const onPrice = (v: string) => {
    setPrice(v)
    const n = Number(v)
    if (!floorTouched && Number.isInteger(n) && n > 0) setFloor(String(suggestFloor(n)))
  }

  function validate(): Errors {
    const next: Errors = {}
    if (!name.trim()) next.name = 'Enter a product name.'
    else if (name.trim().length > 120) next.name = 'Name is too long.'
    const p = Number(price)
    if (!price || !Number.isInteger(p) || p < 1) next.price = 'Enter a whole number above 0.'
    const f = Number(floor)
    if (floor === '' || !Number.isInteger(f) || f < 0) next.floor = 'Enter a whole number, 0 or more.'
    else if (f > p && !next.price) next.floor = 'Floor price cannot be higher than the price.'
    const s = Number(stock)
    if (stock === '' || !Number.isInteger(s) || s < 0) next.stock = 'Enter a whole number, 0 or more.'
    return next
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const input: ProductInput = {
      name: name.trim(),
      niche,
      description: description.trim(),
      price: Number(price),
      floor_price: Number(floor),
      stock: Number(stock),
      active,
      ...(removedImage ? { image_url: null } : image ? {} : product?.image_url ? { image_url: product.image_url } : {}),
    }

    setSaving(true)
    try {
      const body = new FormData()
      body.append('data', JSON.stringify(input))
      if (image) body.append('image', image)
      const res = product ? await productsApi.update(product.id, body) : await productsApi.create(body)
      onSaved(res.product)
      onToast?.(product ? 'Product updated.' : 'Product added.')
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not save the product.'
      setErrors({ name: message })
    } finally {
      setSaving(false)
    }
  }

  const buttons = (
    <div className="flex gap-3">
      <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
      <button
        type="submit"
        disabled={saving}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-70"
      >
        {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {product ? 'Save changes' : 'Add product'}
      </button>
    </div>
  )

  return (
    <form onSubmit={submit} className="space-y-4 pb-24 md:pb-0">
      <Section title="Basics" subtitle="What customers will see in chat and on your catalog.">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-700">Product name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Ankara Gown" className={inputClass(errors.name)} />
          <ErrorText message={errors.name} />
        </div>
        <div>
          <label htmlFor="niche" className="mb-1.5 block text-sm font-medium text-slate-700">Niche</label>
          <select id="niche" value={niche} onChange={(e) => setNiche(e.target.value as Niche)} className={inputClass()}>
            <option value="fashion">Fashion</option>
            <option value="beauty">Beauty</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">Description <span className="font-normal text-slate-400">(optional)</span></label>
          <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} placeholder="Colour, sizes, materials..." className={inputClass()} />
        </div>
      </Section>

      <Section title="Pricing" subtitle="Your assistant will not sell below the floor price.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className="mb-1.5 block text-sm font-medium text-slate-700">Price (₦)</label>
            <input id="price" type="number" inputMode="numeric" min={1} step={1} value={price} onChange={(e) => onPrice(e.target.value)} placeholder="18500" className={inputClass(errors.price)} />
            <ErrorText message={errors.price} />
          </div>
          <div>
            <label htmlFor="floor" className="mb-1.5 block text-sm font-medium text-slate-700">Floor price (₦)</label>
            <input id="floor" type="number" inputMode="numeric" min={0} step={1} value={floor} onChange={(e) => { setFloorTouched(true); setFloor(e.target.value) }} placeholder="14800" className={inputClass(errors.floor)} />
            <p className="mt-1.5 text-xs text-slate-500">Customers never see the floor price.</p>
            <ErrorText message={errors.floor} />
          </div>
        </div>
      </Section>

      <Section title="Stock" subtitle="How many you have available right now.">
        <div className="sm:max-w-xs">
          <label htmlFor="stock" className="mb-1.5 block text-sm font-medium text-slate-700">Units in stock</label>
          <input id="stock" type="number" inputMode="numeric" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} placeholder="10" className={inputClass(errors.stock)} />
          <ErrorText message={errors.stock} />
        </div>
      </Section>

      <Section title="Images" subtitle="A clear photo helps customers decide faster.">
        <ImageUpload
          label="Product image"
          hint="PNG, JPG or WebP, up to 2 MB. Optional."
          file={image}
          onChange={setImage}
          currentImage={removedImage ? null : product?.image_url ?? null}
        />
        {product?.image_url && !removedImage && (
          <button type="button" onClick={() => { setRemovedImage(true); setImage(null) }} className="mt-2 text-sm font-semibold text-red-600 hover:underline">Remove image</button>
        )}
        {removedImage && product?.image_url && (
          <button type="button" onClick={() => setRemovedImage(false)} className="mt-2 text-sm font-semibold text-brand-700 hover:underline">Undo remove</button>
        )}
      </Section>

      <Section title="Visibility" subtitle="Hidden products stay saved but are not offered to customers.">
        <label className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3">
          <span>
            <span className="block text-sm font-semibold text-slate-900">Active</span>
            <span className="block text-xs text-slate-500">{active ? 'Customers can see and order this product.' : 'Hidden from the assistant and store.'}</span>
          </span>
          <button type="button" role="switch" aria-checked={active} onClick={() => setActive((v) => !v)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${active ? 'bg-emerald-500' : 'bg-slate-300'}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${active ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </label>
      </Section>

      <div className="hidden md:block">{buttons}</div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur md:hidden">
        {buttons}
      </div>
    </form>
  )
}
