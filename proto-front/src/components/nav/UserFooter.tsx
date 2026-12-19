import { useAuth } from '../../auth/context'
import { ICON_LOGOUT } from './items'
import { NavIcon } from './NavIcon'

export function UserFooter({ collapsible = false }: { collapsible?: boolean }) {
  const { user, signOut } = useAuth()
  const initial = (user?.name || user?.email || '?').charAt(0).toUpperCase()
  const labelClass = collapsible
    ? 'opacity-0 transition duration-300 group-hover:opacity-100 group-focus-within:opacity-100'
    : ''

  return (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 overflow-hidden px-1.5 py-2">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">{initial}</span>
        <span className={`min-w-0 whitespace-nowrap ${labelClass}`}>
          <span className="block truncate text-sm font-semibold text-white">{user?.name || 'Your account'}</span>
          <span className="block truncate text-xs text-white/50">{user?.email}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={signOut}
        title="Log out"
        className="mt-1 flex w-full items-center gap-4 overflow-hidden whitespace-nowrap rounded-xl px-3.5 py-3 text-sm font-medium text-white/65 outline-none transition-colors hover:bg-red-500/20 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <NavIcon d={ICON_LOGOUT} />
        <span className={labelClass}>Log out</span>
      </button>
    </div>
  )
}
