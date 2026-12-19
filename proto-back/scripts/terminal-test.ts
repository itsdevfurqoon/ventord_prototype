/**
 * Terminal Africa rates smoke test (NO booking / no shipment creation).
 *
 * Docs (confirmed): POST /v1/rates/shipment/quotes
 * https://docs.terminal.africa/tship/rate/get-quotes-for-shipment
 *
 * Run:
 *   pnpm -C proto-back exec tsx scripts/terminal-test.ts
 */
import 'dotenv/config'

const BASE = (process.env.TERMINAL_AFRICA_URL || process.env.TERMINAL_AFRICA_BASE_URL || '').replace(/\/$/, '')
const KEY = process.env.TERMINAL_AFRICA_SECRET_KEY || ''

if (!BASE || !KEY) {
  console.error('Missing TERMINAL_AFRICA_URL or TERMINAL_AFRICA_SECRET_KEY in proto-back/.env')
  process.exit(1)
}

// Hardcoded pickup (Ilorin) and delivery (Lagos) as requested.
// Using the quotes endpoint: accepts inline address objects (no pre-created IDs).
const payload = {
  pickup_address: {
    first_name: 'Pickup',
    last_name: 'Sender',
    email: 'pickup@example.com',
    phone: '+2348000000001',
    line1: '1 Tanke Road',
    city: 'Ilorin',
    state: 'Kwara',
    country: 'NG',
    zip: '240001',
  },
  delivery_address: {
    first_name: 'Delivery',
    last_name: 'Receiver',
    email: 'delivery@example.com',
    phone: '+2348000000002',
    line1: '1 Admiralty Way',
    city: 'Lekki',
    state: 'Lagos',
    country: 'NG',
    zip: '105102',
  },
  parcel: {
    description: 'Test parcel',
    weight_unit: 'kg',
    items: [
      {
        name: 'Item',
        description: 'Test item',
        quantity: 1,
        value: 5000,
        currency: 'NGN',
        weight: 1,
      },
    ],
    packaging: {
      length: 30,
      width: 20,
      height: 10,
      weight: 1,
      weight_unit: 'kg',
      size_unit: 'cm',
      type: 'box',
    },
  },
  currency: 'NGN',
  // persist_data false so we don't create stored shipment/parcel/address records
  persist_data: false,
}

async function main() {
  const url = `${BASE}/v1/rates/shipment/quotes`
  console.log('POST', url)
  console.log('Request payload:', JSON.stringify(payload, null, 2))

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const text = await res.text()
  console.log('Status:', res.status)
  console.log('Raw response:')
  console.log(text)
}

main().catch((e) => {
  console.error('Request failed:', e)
  process.exit(1)
})
