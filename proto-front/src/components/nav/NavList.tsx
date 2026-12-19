import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAV_ITEMS } from './items'
import { NavIcon } from './NavIcon'

type Props = {
  // Desktop rail: labels stay hidden until the sidebar (.group) is hovered or focused.
  collapsible?: boolean
  onNavigate?: () => void
}

export function NavList({ collapsible = false, onNavigate }: Props) {
  const location = useLocation()
  const [openProducts, setOpenProducts] = useState(false)
  const productsActive = location.pathname.startsWith('/app/products')
  const submenuOpen = collapsible ? true : openProducts || productsActive

  const labelClass = collapsible
    ? 'opacity-0 -translate-x-2 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100'
    : ''

  return (
    <ul className="space-y-1">
      {NAV_ITEMS.map((item) => {
        if (item.children) {
          return (
            <li key={item.to}>
              <div className="relative">
                {productsActive && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-400" />}
                <button
                  type="button"
                  onClick={() => setOpenProducts((v) => !v)}
                  title={item.label}
                  aria-expanded={submenuOpen}
                  className={`flex w-full items-center gap-4 overflow-hidden whitespace-nowrap rounded-xl px-3.5 py-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${
                    productsActive ? 'bg-white/15 text-white shadow-inner' : 'text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <NavIcon d={item.icon} />
                  <span className={`flex-1 text-left ${labelClass}`}>{item.label}</span>
                  <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 transition ${labelClass} ${collapsible || submenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>

              {submenuOpen && (
                <ul className={`mt-1 space-y-1 border-l border-white/15 py-1 pl-4 ${collapsible ? 'ml-3 hidden group-hover:block group-focus-within:block' : 'ml-3'}`}>
                  {item.children.map((child) => (
                    <li key={child.to}>
                      <NavLink
                        to={child.to}
                        end
                        onClick={onNavigate}
                        className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${isActive ? 'bg-white/15 font-semibold text-white' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
                      >
                        {child.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        }

        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/app'}
              onClick={onNavigate}
              title={item.label}
              className={({ isActive }) =>
                `relative flex items-center gap-4 overflow-hidden whitespace-nowrap rounded-xl px-3.5 py-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  isActive ? 'bg-white/15 text-white shadow-inner' : 'text-white/65 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-400" />}
                  <NavIcon d={item.icon} />
                  <span className={labelClass}>{item.label}</span>
                </>
              )}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}
