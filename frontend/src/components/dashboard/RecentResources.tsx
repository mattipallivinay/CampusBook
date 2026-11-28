import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getResources, type Resource } from '../../services/resourceService'

function RecentResources() {
  const [resources, setResources] = useState<Resource[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getResources(null, controller.signal)
      .then(items => setResources(items.slice(0, 3)))
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Recently added resources</h2>
        <Link to="/resources" className="shrink-0 text-sm font-medium text-violet-300 hover:underline">View all</Link>
      </div>
      {failed ? <p role="alert" className="text-sm text-slate-300">Resources could not be loaded.</p>
        : !resources ? <p role="status" className="text-sm text-slate-300">Loading resources…</p>
        : resources.length === 0 ? <p className="text-sm text-slate-300">No study resources have been published yet.</p>
        : <ul className="space-y-2">{resources.map(resource => (
          <li key={resource.id}>
            <Link to={`/resources?course=${encodeURIComponent(resource.course.id)}`} className="flex items-center gap-3 rounded-xl border border-white/10 p-3 hover:bg-white/5">
              <FileText size={20} className="shrink-0 text-violet-300" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block break-words text-sm font-semibold">{resource.title}</span>
                <span className="block text-xs text-slate-400">{resource.course.code} · {new Date(resource.createdAt).toLocaleDateString('en-IN')}</span>
              </span>
            </Link>
          </li>
        ))}</ul>}
    </section>
  )
}

export default RecentResources
