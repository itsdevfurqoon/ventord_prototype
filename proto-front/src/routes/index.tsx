import type { RouteObject } from 'react-router-dom'
import { createElement } from 'react'
import { laneARoutes } from './laneA'
import { laneBRoutes } from './laneB'
import { InboxPage } from '../pages/Inbox'
import { DeliveryPage } from '../pages/Delivery'
import { SettingsPage } from '../pages/Settings'
import { ChannelsPage } from '../pages/Channels'
import { ReportsPage } from '../pages/Reports'
import Orders from '../pages/Orders'

const elements = {
  inbox: InboxPage,
  orders: Orders,
  delivery: DeliveryPage,
  settings: SettingsPage,
  channels: ChannelsPage,
  reports: ReportsPage,
} as const

export const laneRouteItems = [...laneARoutes, ...laneBRoutes]

export function buildLaneRoutes(): RouteObject[] {
  return laneRouteItems.map((r) => ({
    path: r.path.replace(/^\/app\/?/, ''),
    element: createElement(elements[r.elementKey]),
  }))
}
