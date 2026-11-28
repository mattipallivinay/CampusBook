import { useNavigate, useOutletContext } from 'react-router-dom'
import type { UserProfile } from '../services/settingsService'
import { logoutUser } from '../services/authService'

function Settings() {
  const profile = useOutletContext<UserProfile>()
  const navigate = useNavigate()
  const details = [
    ['Name', profile.name],
    ['Email', profile.email],
    ['Role', profile.role.charAt(0) + profile.role.slice(1).toLowerCase()],
    ['Member since', new Date(profile.createdAt).toLocaleDateString('en-IN')],
  ]

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-white">Account</h1>
      <dl className="grid gap-5 rounded-2xl border border-white/10 bg-slate-900 p-5 sm:grid-cols-2 sm:p-6">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-slate-400">{label}</dt>
            <dd className="mt-1 break-words font-medium text-white">{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={() => {
        logoutUser()
        navigate('/login', { replace: true })
      }} className="rounded-lg border border-red-400/40 px-5 py-3 text-sm font-semibold text-red-300 hover:bg-red-500/10">
        Sign out
      </button>
    </div>
  )
}

export default Settings
