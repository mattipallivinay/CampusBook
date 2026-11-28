import { ArrowRight, BrainCircuit } from 'lucide-react'
import { Link } from 'react-router-dom'

function AIAssistantCard() {
  return (
    <section className="rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-950 to-slate-900 p-5 sm:p-6">
      <BrainCircuit size={28} className="text-violet-300" aria-hidden="true" />
      <h2 className="mt-4 text-xl font-bold text-white">AI Tutor</h2>
      <p className="mt-2 text-sm leading-6 text-slate-300">Ask about a PDF or an enrolled course and open the cited pages.</p>
      <Link to="/ai-assistant" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-500">
        Open AI Tutor <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </section>
  )
}

export default AIAssistantCard
