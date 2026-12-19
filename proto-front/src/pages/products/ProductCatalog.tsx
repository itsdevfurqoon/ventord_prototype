import { useEffect, useState } from 'react'
import { Icon } from '../../components/icons'
import { Modal } from '../../components/Modal'
import { Toast } from '../../components/Toast'
import { CartProvider } from '../../buyer/CartContext'
import { ShopCatalog } from '../../buyer/ShopCatalog'
import { ApiError, type Product, type PublicProduct, type PublicShop } from '../../lib/api'
import { settingsApi, storeLinkApi, type ShopSettings, type StoreLink } from '../../lib/laneAApi'

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function linkHref(url: string | null, slug: string | null) {
  if (url) return url
  return slug ? `/s/${slug}` : ''
}

export function ProductCatalog({ products }: { products: Product[] }) {
  const [link, setLink] = useState<StoreLink | null>(null)
  const [shop, setShop] = useState<ShopSettings | null>(null)
  const [draftSlug, setDraftSlug] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [slugError, setSlugError] = useState('')
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    storeLinkApi.get()
      .then((res) => {
        if (!live) return
        setLink(res.storeLink)
        setDraftSlug(res.storeLink.slug ?? '')
      })
      .catch((e) => { if (live) setToast(e instanceof ApiError ? e.message : 'Could not load your store link.') })
      .finally(() => { if (live) setLoading(false) })
    settingsApi.get()
      .then((res) => { if (live) setShop(res.settings) })
      .catch(() => {})
    return () => { live = false }
  }, [])

  async function copy() {
    const href = linkHref(link?.url ?? null, link?.slug ?? null)
    if (!href) return
    const absolute = href.startsWith('http') ? href : `${window.location.origin}${href}`
    try {
      await navigator.clipboard.writeText(absolute)
      setToast('Store link copied.')
    } catch {
      setToast('Copy failed. Select the link and copy it manually.')
    }
  }

  async function saveSlug() {
    const value = draftSlug.trim()
    if (!slugPattern.test(value)) {
      setSlugError('Use lowercase letters, numbers and dashes.')
      return
    }
    setSlugError('')
    setSaving(true)
    try {
      const res = await storeLinkApi.update({ store_slug: value })
      setLink(res.storeLink)
      setDraftSlug(res.storeLink.slug ?? '')
      setToast('Store link updated.')
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Could not update your store link.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleEnabled() {
    if (!link) return
    setSaving(true)
    try {
      const res = await storeLinkApi.update({ store_link_enabled: !link.enabled })
      setLink(res.storeLink)
      setToast(res.storeLink.enabled ? 'Store link is on.' : 'Store link is off.')
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Could not update your store link.')
    } finally {
      setSaving(false)
    }
  }

  async function regenerate() {
    setSaving(true)
    try {
      const res = await storeLinkApi.regenerate()
      setLink(res.storeLink)
      setDraftSlug(res.storeLink.slug ?? '')
      setConfirmRegenerate(false)
      setToast('New store link generated.')
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Could not regenerate your store link.')
    } finally {
      setSaving(false)
    }
  }

  const previewProducts: PublicProduct[] = products
    .filter((p) => p.active)
    .map((p) => ({
      id: p.id,
      name: p.name,
      niche: p.niche,
      price: p.price,
      stock_status: p.stock <= 0 ? 'sold_out' : p.stock <= 5 ? 'low_stock' : 'in_stock',
      image_url: p.image_url,
    }))
  const previewShop: PublicShop = {
    name: shop?.shop_name ?? 'Your store',
    phone: shop?.seller_phone ?? null,
    address: typeof shop?.pickup_address === 'object' && shop.pickup_address !== null
      ? Object.values(shop.pickup_address).filter((v): v is string => typeof v === 'string' && v.trim().length > 0).join(', ')
      : null,
    logo_url: null,
    assistant_name: shop?.agent_name ?? null,
    store_slug: link?.slug ?? null,
    store_link_enabled: link?.enabled ?? true,
    delivery_options: [],
    payment_instructions: {},
  }

  const href = linkHref(link?.url ?? null, link?.slug ?? null)

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your store link</h2>
            <p className="mt-1 text-sm text-slate-500">Share this permanent link anywhere. It always shows your full catalog.</p>
          </div>
          {link && (
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <button
                type="button"
                role="switch"
                aria-checked={link.enabled}
                disabled={saving}
                onClick={toggleEnabled}
                className={`relative h-6 w-11 rounded-full transition disabled:opacity-50 ${link.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${link.enabled ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
              {link.enabled ? 'On' : 'Off'}
            </label>
          )}
        </div>

        {loading ? (
          <div className="mt-5 h-20 animate-pulse rounded-xl bg-slate-100" />
        ) : (
          <>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5">
                <Icon name="external" className="h-4 w-4 shrink-0 text-slate-400" />
                <code className="truncate text-sm text-slate-800">{href || 'No link yet'}</code>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={copy} disabled={!href} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  <Icon name="copy" className="h-4 w-4" /> Copy
                </button>
                <a href={href || '#'} target="_blank" rel="noreferrer" aria-disabled={!href} className={`inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 ${href ? '' : 'pointer-events-none opacity-50'}`}>
                  <Icon name="external" className="h-4 w-4" /> Open
                </a>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-brand-50 p-4 text-sm text-brand-900 ring-1 ring-brand-100">
              Your assistant sends a shorter link filtered to what customers asked for. This link shows everything.
            </div>

            <div className="mt-5 border-t border-slate-100 pt-5">
              <label htmlFor="store-slug" className="mb-1.5 block text-sm font-medium text-slate-700">Edit link</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center rounded-xl border border-slate-300 px-3">
                  <span className="shrink-0 text-sm text-slate-400">/s/</span>
                  <input
                    id="store-slug"
                    value={draftSlug}
                    onChange={(e) => { setDraftSlug(e.target.value); setSlugError('') }}
                    className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-slate-900 outline-none"
                  />
                </div>
                <button type="button" onClick={saveSlug} disabled={saving || draftSlug === (link?.slug ?? '')} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Save</button>
                <button type="button" onClick={() => setConfirmRegenerate(true)} disabled={saving} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Regenerate link</button>
              </div>
              {slugError && <p className="mt-1.5 text-xs font-medium text-red-600">{slugError}</p>}
            </div>
          </>
        )}
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Buyer catalog preview</h2>
          <p className="mt-1 text-sm text-slate-500">Exactly what customers see when they open your store link.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <CartProvider scope="catalog-preview">
              <div className="p-4 sm:p-6">
                <ShopCatalog products={previewProducts} shop={previewShop} />
              </div>
            </CartProvider>
          </div>
        </div>
      </section>

      {confirmRegenerate && (
        <Modal title="Regenerate store link?" onClose={() => setConfirmRegenerate(false)}>
          <div className="space-y-4">
            <p className="text-slate-600">Your current link will stop working and customers will need the new one. Anything you shared before will no longer open your store.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmRegenerate(false)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={regenerate} disabled={saving} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-70">Regenerate</button>
            </div>
          </div>
        </Modal>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  )
}
