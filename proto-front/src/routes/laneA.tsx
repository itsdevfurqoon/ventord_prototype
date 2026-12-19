export type RouteItem = {
  path: string
  title: string
  elementKey: 'inbox' | 'orders' | 'delivery' | 'settings'
}

// Lane A owns this file. Combined once in the main router.
export const laneARoutes: RouteItem[] = [
  { path: '/app/inbox', title: 'Inbox', elementKey: 'inbox' },
  { path: '/app/orders', title: 'Orders', elementKey: 'orders' },
  { path: '/app/delivery', title: 'Delivery', elementKey: 'delivery' },
  { path: '/app/settings', title: 'Settings', elementKey: 'settings' },
]
