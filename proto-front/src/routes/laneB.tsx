export type RouteItem = {
  path: string
  title: string
  elementKey: 'channels' | 'reports'
}

// Lane B owns this file. Combined once in the main router.
export const laneBRoutes: RouteItem[] = [
  { path: '/app/channels', title: 'Channels', elementKey: 'channels' },
  { path: '/app/reports', title: 'Reports', elementKey: 'reports' },
]
