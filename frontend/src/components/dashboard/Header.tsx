import { Link, useLocation } from 'react-router-dom'
import { navigation } from '../../config/navigation'
import type { UserProfile } from '../../services/settingsService'

function Header({ user }: { user: UserProfile }) {
  const { pathname } = useLocation()
  const section = navigation.find(item => item.path === pathname)?.label

  return (
    <header className="flex min-h-16 items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6 xl:px-8">
      <span className="text-sm font-medium text-slate-300">{section}</span>
      <Link to="/settings" aria-label={`Account for ${user.name}`} className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-violet-400">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet-600 text-sm font-semibold">{user.name.charAt(0).toUpperCase()}</span>
        <span className="truncate text-sm">{user.name}</span>
      </Link>
    </header>
  )
}

export default Header
