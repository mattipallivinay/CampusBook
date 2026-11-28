import axios from 'axios'
import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/sidebar/Sidebar'
import Header from '../components/dashboard/Header'
import { getCurrentUser, type UserProfile } from '../services/settingsService'
import { logoutUser } from '../services/authService'

function DashboardLayout() {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [state, setState] = useState<'loading' | 'expired' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const location = useLocation()

  useEffect(() => {
    let active = true
    getCurrentUser().then(profile => {
      if (active) setUser(profile)
    }).catch(error => {
      if (!active) return
      if (axios.isAxiosError(error) && [401, 404].includes(error.response?.status ?? 0)) {
        logoutUser()
        setState('expired')
      } else {
        setState('error')
      }
    })
    return () => { active = false }
  }, [attempt])

  if (state === 'expired') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!user) return (
    <main className="mx-auto max-w-lg p-8 text-slate-300">
      {state === 'loading' ? <p role="status">Loading your workspace…</p> : (
        <>
          <p role="alert">Could not connect to CampusBook.</p>
          <button className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-white" onClick={() => {
            setState('loading')
            setAttempt(value => value + 1)
          }}>Try again</button>
        </>
      )}
    </main>
  )

  return (
    <div className="min-h-screen bg-slate-950 text-white md:flex">
      <Sidebar role={user.role} />
      <div className="min-w-0 flex-1">
        <Header user={user} />
        <main id="main-content" className="mx-auto max-w-[96rem] p-4 sm:p-6 xl:p-8">
          <Outlet context={user} />
        </main>
      </div>
    </div>
  )
}

export default DashboardLayout
