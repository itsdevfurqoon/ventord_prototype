export type NavItem = {
  label: string
  to: string
  // SVG path data (24x24 stroke icon)
  icon: string
  children?: { label: string; to: string }[]
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/app', icon: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z' },
  { label: 'Inbox', to: '/app/inbox', icon: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z' },
  { label: 'Orders', to: '/app/orders', icon: 'M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01' },
  {
    label: 'Products',
    to: '/app/products/list',
    icon: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
    children: [
      { label: 'Product list', to: '/app/products/list' },
      { label: 'Add product', to: '/app/products/add' },
      { label: 'Catalog', to: '/app/products/catalog' },
    ],
  },
  { label: 'Delivery', to: '/app/delivery', icon: 'M3 7h11v8H3zM14 10h4l3 3v2h-7v-5zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' },
  { label: 'Reports', to: '/app/reports', icon: 'M4 19h16M7 16V9m5 7V5m5 11v-7' },
  { label: 'Channels', to: '/app/channels', icon: 'M4 5h16v10H7l-3 3V5z' },
  { label: 'Settings', to: '/app/settings', icon: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4' },
]

export const ICON_LOGOUT = 'M9 21H5a2 2 0 0 0-4-4H8M16 17l5-5-5-5M21 12H9'
