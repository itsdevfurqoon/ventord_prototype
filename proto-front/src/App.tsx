import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { AppShell } from './components/AppShell'
import { NAV_ITEMS } from './components/nav/items'
import { RequireAuth, RequireGuest } from './components/RequireGuest'
import ComingSoon from './pages/ComingSoon'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Products from './pages/Products'
import { ProductCatalogPage, ProductEditorPage, ProductListPage } from './pages/products/ProductRoutes'
import Setup from './pages/Setup'
import Signup from './pages/Signup'
import { CatalogLinkPage, StorefrontPage } from './buyer/ShopPage'
import { CheckoutPage } from './buyer/CheckoutPage'
import { OrderStatusPage } from './buyer/OrderStatusPage'
import { InboxPage } from './pages/Inbox'
import Orders from './pages/Orders'
import { DeliveryPage } from './pages/Delivery'
import { ReportsPage } from './pages/Reports'
import { ChannelsPage } from './pages/Channels'
import { SettingsPage } from './pages/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<RequireGuest><Login /></RequireGuest>} />
          <Route path="/signup" element={<RequireGuest><Signup /></RequireGuest>} />
          <Route path="/setup" element={<RequireAuth allowUnonboarded><Setup /></RequireAuth>} />

          {/* Lane B: public storefront (no auth) */}
          <Route path="/s/:slug" element={<StorefrontPage />} />
          <Route path="/s/:slug/checkout" element={<CheckoutPage kind="store" />} />
          <Route path="/shop/:token" element={<CatalogLinkPage />} />
          <Route path="/shop/:token/checkout" element={<CheckoutPage kind="catalog" />} />
          <Route path="/shop/order/:trackingToken" element={<OrderStatusPage />} />

          <Route element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route path="/app" element={<Dashboard />} />
            <Route path="/app/inbox" element={<InboxPage />} />
            <Route path="/app/orders" element={<Orders />} />
            <Route path="/app/products" element={<Products />}>
              <Route index element={<Navigate to="list" replace />} />
              <Route path="list" element={<ProductListPage />} />
              <Route path="add" element={<ProductEditorPage />} />
              <Route path="edit/:productId" element={<ProductEditorPage />} />
              <Route path="catalog" element={<ProductCatalogPage />} />
              <Route path="*" element={<Navigate to="list" replace />} />
            </Route>
            <Route path="/app/delivery" element={<DeliveryPage />} />
            <Route path="/app/reports" element={<ReportsPage />} />
            <Route path="/app/channels" element={<ChannelsPage />} />
            <Route path="/app/settings" element={<SettingsPage />} />
            {NAV_ITEMS.filter((item) => !['/app','/app/inbox','/app/orders','/app/products/list'].includes(item.to) && !item.to.startsWith('/app/products') && !['/app/delivery','/app/reports','/app/channels','/app/settings'].includes(item.to)).map((item) => (
              <Route key={item.to} path={item.to} element={<ComingSoon title={item.label} />} />
            ))}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
