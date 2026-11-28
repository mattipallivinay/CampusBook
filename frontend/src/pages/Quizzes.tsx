import axios from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { BACKEND_API_URL } from '../config/api'
import type { UserProfile } from '../services/settingsService'

type Question = {
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
  sourcePage?: number
}
type Draft = { title: string; questions: Question[]; sourceDocumentId?: string }
type QuizCard = { id: string; title: string; courseId: string; publishedAt: string | null; course: { title: string } }
type QuizView = { id: string; title: string; questions: Pick<Question, 'prompt' | 'options'>[]; latestAttempt: { score: number } | null }
type Result = { score: number; total: number; sourceUrl: string | null; review: {
  correctIndex: number; explanation: string; sourcePage?: number; isCorrect: boolean
}[] }
type Course = { id: string; title: string }
type Source = { document_id: string; resource: { title: string; course: Course } | null }

const api = axios.create({ baseURL: BACKEND_API_URL })
api.interceptors.request.use(request => {
  request.headers.Authorization = `Bearer ${localStorage.getItem('token')}`
  return request
})

const field = 'mt-1 w-full rounded-lg border border-white/15 bg-slate-950 p-2 text-white'
const button = 'rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50'
const outline = 'rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50'
const blankQuestion = (): Question => ({ prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' })
const blankDraft = (): Draft => ({ title: '', questions: [blankQuestion()] })

function Quizzes() {
  const { role } = useOutletContext<UserProfile>()
  const staff = role !== 'STUDENT'
  const [params] = useSearchParams()
  const courseFilter = staff ? null : params.get('course')
  const [cards, setCards] = useState<QuizCard[] | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [courseId, setCourseId] = useState('')
  const [documentId, setDocumentId] = useState('')
  const [draft, setDraft] = useState<Draft>(blankDraft)
  const [draftId, setDraftId] = useState('')
  const [published, setPublished] = useState(false)
  const [quiz, setQuiz] = useState<QuizView | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const listPath = courseFilter ? `/quizzes?course=${encodeURIComponent(courseFilter)}` : '/quizzes'
  useEffect(() => {
    const controller = new AbortController()
    api.get<{ data: QuizCard[] }>(listPath, { signal: controller.signal })
      .then(response => setCards(response.data.data))
      .catch(() => { if (!controller.signal.aborted) setError('Unable to load quizzes.') })
    if (staff) {
      api.get<{ data: Course[] }>('/courses', { signal: controller.signal })
        .then(response => setCourses(response.data.data))
        .catch(() => { if (!controller.signal.aborted) setError('Unable to load courses.') })
      api.get<{ documents: Source[] }>('/ai/documents', { signal: controller.signal })
        .then(response => setSources(response.data.documents))
        .catch(() => { if (!controller.signal.aborted) setMessage('PDF selection is unavailable. You can still write a quiz manually.') })
    }
    return () => controller.abort()
  }, [listPath, staff])

  const perform = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
    } catch (reason) {
      setError(axios.isAxiosError<{ message?: string }>(reason)
        ? reason.response?.data?.message ?? 'The quiz request failed. Try again.'
        : 'The quiz request failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const openQuiz = (id: string) => void perform(async () => {
    if (staff) {
      const response = await api.get<{ data: Draft & { courseId: string; publishedAt: string | null } }>(`/quizzes/${id}`)
      setDraft(response.data.data)
      setCourseId(response.data.data.courseId)
      setDraftId(id)
      setPublished(Boolean(response.data.data.publishedAt))
      setDocumentId('')
    } else {
      const response = await api.get<{ data: QuizView }>(`/quizzes/${id}`)
      setQuiz(response.data.data)
      setAnswers(response.data.data.questions.map(() => -1))
      setResult(null)
    }
  })

  const saveDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const publish = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter).get('action') === 'publish'
    void perform(async () => {
      if (draftId) {
        await api.patch(`/quizzes/${draftId}`, { title: draft.title, questions: draft.questions, publish })
      } else {
        const response = await api.post<{ data: { id: string } }>('/quizzes', { ...draft, courseId })
        setDraftId(response.data.data.id)
      }
      setPublished(publish)
      setMessage(publish ? 'Quiz published.' : 'Draft saved.')
      const response = await api.get<{ data: QuizCard[] }>(listPath)
      setCards(response.data.data)
    })
  }

  const changeQuestion = (index: number, values: Partial<Question>) => setDraft(previous => ({
    ...previous,
    questions: previous.questions.map((item, position) => position === index ? { ...item, ...values } : item),
  }))

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Course Quizzes</h1>
        <p className="mt-1 text-sm text-slate-300">{staff ? 'Review drafts before publishing them to enrolled students.' : 'Practice with quizzes published for your courses.'}</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-red-300">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-violet-500/10 p-3 text-violet-200">{message}</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(13rem,1fr)_minmax(0,3fr)]">
        <section aria-label="Available quizzes" className="space-y-3">
          {staff && <button type="button" className={outline} disabled={busy} onClick={() => {
            setDraft(blankDraft()); setDraftId(''); setPublished(false); setDocumentId('')
          }}>New draft</button>}
          {!cards ? <p className="text-sm text-slate-400">{error ? 'Quiz list unavailable.' : 'Loading quizzes…'}</p>
            : cards.length === 0 ? <p className="text-sm text-slate-400">{staff ? 'No quizzes yet.' : 'No published quizzes are available.'}</p>
            : cards.map(card => (
              <button type="button" key={card.id} disabled={busy} onClick={() => openQuiz(card.id)}
                aria-pressed={staff ? draftId === card.id : quiz?.id === card.id}
                className="block w-full rounded-xl border border-white/10 bg-slate-900 p-3 text-left hover:bg-slate-800 aria-pressed:border-violet-400">
                <span className="block font-medium">{card.title}</span>
                <span className="text-sm text-slate-400">{card.course.title}{staff && (card.publishedAt ? ' · Published' : ' · Draft')}</span>
              </button>
            ))}
        </section>
        {staff ? (
          <form onSubmit={saveDraft} className="space-y-4 rounded-2xl border border-white/10 bg-slate-900 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">{published ? 'Published quiz' : 'Quiz draft'}</h2>
            <fieldset disabled={busy || published} className="space-y-4">
              <label className="block text-sm">Course
                <select aria-label="Course" className={field} required value={courseId} disabled={Boolean(draftId)} onChange={event => {
                  setCourseId(event.target.value); setDocumentId('')
                  setDraft(previous => ({ title: previous.title, questions: previous.questions.map(item => ({
                    prompt: item.prompt, options: item.options, explanation: item.explanation, correctIndex: item.correctIndex,
                  })) }))
                }}>
                  <option value="">Select a course</option>
                  {courses.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
              {!draftId && (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="min-w-0 flex-1 text-sm">Source PDF (optional)
                    <select aria-label="Source PDF" className={field} value={documentId} onChange={event => setDocumentId(event.target.value)}>
                      <option value="">Select an indexed course PDF</option>
                      {sources.filter(item => item.resource?.course.id === courseId).map(item => (
                        <option key={item.document_id} value={item.document_id}>{item.resource?.title}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className={outline} disabled={!documentId || !courseId} onClick={() => void perform(async () => {
                    const response = await api.post<{ data: Draft }>('/quizzes/generate', { documentId, courseId })
                    setDraft(response.data.data)
                    setMessage('Review the answers, explanations, and references before publishing.')
                  })}>Generate draft</button>
                </div>
              )}
              <label className="block text-sm">Quiz title
                <input className={field} required maxLength={120} value={draft.title} onChange={event => setDraft(previous => ({ ...previous, title: event.target.value }))} />
              </label>
              {draft.questions.map((item, index) => (
                <fieldset key={index} className="space-y-2 rounded-xl border border-white/10 p-3">
                  <legend className="px-1 text-sm font-semibold">Question {index + 1}</legend>
                  <label className="block text-sm">Prompt
                    <input className={field} required maxLength={600} value={item.prompt} onChange={event => changeQuestion(index, { prompt: event.target.value })} />
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {item.options.map((option, optionIndex) => (
                      <label key={optionIndex} className="text-sm">Option {optionIndex + 1}
                        <input className={field} required maxLength={300} value={option} onChange={event =>
                          changeQuestion(index, { options: item.options.map((value, i) => i === optionIndex ? event.target.value : value) })
                        } />
                      </label>
                    ))}
                  </div>
                  <label className="block text-sm">Correct option
                    <select className={field} value={item.correctIndex} onChange={event => changeQuestion(index, { correctIndex: Number(event.target.value) })}>
                      {item.options.map((_, optionIndex) => <option key={optionIndex} value={optionIndex}>Option {optionIndex + 1}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm">Explanation
                    <textarea aria-label={`Explanation for question ${index + 1}`} className={field} required maxLength={1500} value={item.explanation} onChange={event => changeQuestion(index, { explanation: event.target.value })} />
                  </label>
                  {draft.sourceDocumentId && <label className="block text-sm">Source page (optional)
                    <input className={field} type="number" min={1} value={item.sourcePage ?? ''} onChange={event => {
                      const value = event.target.value
                      if (value) changeQuestion(index, { sourcePage: Number(value) })
                      else setDraft(previous => ({ ...previous, questions: previous.questions.map((entry, position) => {
                        if (position !== index) return entry
                        const copy = { ...entry }
                        delete copy.sourcePage
                        return copy
                      }) }))
                    }} />
                  </label>}
                  {!published && draft.questions.length > 1 && (
                    <button type="button" className="text-sm text-red-300 hover:underline" onClick={() =>
                      setDraft(previous => ({ ...previous, questions: previous.questions.filter((_, position) => position !== index) }))
                    }>Remove question</button>
                  )}
                </fieldset>
              ))}
              {!published && <div className="flex flex-wrap gap-2">
                <button type="button" className={outline} disabled={draft.questions.length >= 20} onClick={() =>
                  setDraft(previous => ({ ...previous, questions: [...previous.questions, blankQuestion()] }))
                }>Add question</button>
                <button type="submit" name="action" value="save" className={button}>Save draft</button>
                {draftId && <button type="submit" name="action" value="publish" className={outline}>Publish quiz</button>}
              </div>}
            </fieldset>
          </form>
        ) : quiz ? (
          <form className="space-y-4 rounded-2xl border border-white/10 bg-slate-900 p-4 sm:p-6" onSubmit={event => {
            event.preventDefault()
            void perform(async () => {
              const response = await api.post<{ data: Result }>(`/quizzes/${quiz.id}/attempts`, { answers })
              setResult(response.data.data)
              setQuiz({ ...quiz, latestAttempt: { score: response.data.data.score } })
            })
          }}>
            <h2 className="text-lg font-semibold">{quiz.title}</h2>
            {result ? <p role="status" className="text-violet-200">Score: {result.score} / {result.total}</p>
              : quiz.latestAttempt && <p className="text-sm text-slate-300">Last score: {quiz.latestAttempt.score} / {quiz.questions.length}</p>}
            {quiz.questions.map((item, index) => (
              <fieldset key={index} disabled={busy || Boolean(result)} className="space-y-2 rounded-xl border border-white/10 p-3">
                <legend className="px-1 font-medium">{index + 1}. {item.prompt}</legend>
                {item.options.map((option, optionIndex) => (
                  <label key={optionIndex} className="flex items-start gap-2 text-sm text-slate-200">
                    <input type="radio" name={`question-${index}`} checked={answers[index] === optionIndex}
                      onChange={() => setAnswers(previous => previous.map((value, position) => position === index ? optionIndex : value))} />
                    {option}
                  </label>
                ))}
                {result && <div className="text-sm text-slate-200">
                  <p className={result.review[index].isCorrect ? 'text-emerald-300' : 'text-amber-300'}>
                    {result.review[index].isCorrect ? 'Correct' : `Correct answer: ${item.options[result.review[index].correctIndex]}`}
                  </p>
                  <p>{result.review[index].explanation}</p>
                  {result.sourceUrl && result.review[index].sourcePage && (
                    <a className="text-violet-300 underline" target="_blank" rel="noreferrer"
                      href={`${result.sourceUrl.split('#')[0]}#page=${result.review[index].sourcePage}`}>Open source page {result.review[index].sourcePage}</a>
                  )}
                </div>}
              </fieldset>
            ))}
            {result ? <button type="button" className={outline} onClick={() => {
              setResult(null); setAnswers(quiz.questions.map(() => -1))
            }}>Retry quiz</button>
              : <button type="submit" className={button} disabled={busy || answers.some(value => value < 0)}>Submit answers</button>}
          </form>
        ) : <p className="text-sm text-slate-300">Select a quiz to start.</p>}
      </div>
    </div>
  )
}

export default Quizzes
