import { useState } from 'react'
import { GraduationCap, Menu, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { navigation } from '../../config/navigation'
import type { UserProfile } from '../../services/settingsService'

function Sidebar({ role }: { role: UserProfile['role'] }) {
  const [open, setOpen] = useState(false)

  return (
    <aside className="border-b border-white/10 bg-slate-900 p-4 md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r lg:w-64 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <Link to="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-3 font-bold text-white focus-visible:outline-2 focus-visible:outline-violet-400">
          <span className="rounded-xl bg-violet-600 p-2"><GraduationCap size={24} /></span>
          CampusBook
        </Link>
        <button type="button" className="rounded-lg p-2 text-slate-200 hover:bg-white/10 md:hidden"
          aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}
          aria-controls="workspace-navigation" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      <nav id="workspace-navigation" aria-label="Workspace" className={`mt-4 space-y-1 md:mt-8 md:block ${open ? 'block' : 'hidden'}`}>
        {navigation.filter(item => !item.roles || item.roles.includes(role)).map(({ path, label, icon: Icon }) => (
          <NavLink key={path} to={path} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm focus-visible:outline-2 focus-visible:outline-violet-400 ${isActive ? 'bg-violet-600 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
            <Icon size={19} aria-hidden="true" />{label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

export default Sidebar
