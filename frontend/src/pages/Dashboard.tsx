import { Link, useOutletContext } from 'react-router-dom'
import StatsCards from '../components/dashboard/StatsCards'
import RecentResources from '../components/dashboard/RecentResources'
import AIAssistantCard from '../components/dashboard/AIAssistantCard'
import type { UserProfile } from '../services/settingsService'

const workspaceAction = {
  STUDENT: { path: '/courses', label: 'Go to My Courses', description: 'Open course materials and pick up studying.' },
  FACULTY: { path: '/faculty-resources', label: 'Manage resource uploads', description: 'Publish course PDFs and check their indexing status.' },
  ADMIN: { path: '/course-catalog', label: 'View the course catalog', description: 'Review the courses available on CampusBook.' },
}

function Dashboard() {
  const user = useOutletContext<UserProfile>()
  const action = workspaceAction[user.role]

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 sm:p-7">
        <h1 className="break-words text-2xl font-bold text-white sm:text-3xl">Welcome, {user.name}</h1>
        <p className="mt-2 text-sm text-slate-300">{action.description}</p>
        <Link to={action.path} className="mt-4 inline-block rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500">{action.label}</Link>
      </section>
      <StatsCards role={user.role} />
      <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
        <RecentResources />
        <AIAssistantCard />
      </div>
    </div>
  )
}

export default Dashboard
