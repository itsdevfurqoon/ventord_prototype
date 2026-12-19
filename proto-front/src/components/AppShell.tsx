import { Outlet } from 'react-router-dom'
import { MobileNav } from './nav/MobileNav'
import { Sidebar } from './nav/Sidebar'

// Layout for every signed-in page: sidebar on desktop, hamburger drawer on mobile.
export function AppShell() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <MobileNav />
      {/* md:pl-[72px] reserves the collapsed rail; the expanded sidebar overlays the content. */}
      <main className="md:pl-[72px]">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
