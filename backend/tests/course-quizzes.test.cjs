const assert = require('node:assert/strict')
const { once } = require('node:events')
const { test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')
const prisma = require('../dist/config/prisma.js').default
const routes = require('../dist/routes/quiz.routes.js').default

test('quiz drafts are staff-reviewed and answers are graded server-side', async (t) => {
  process.env.JWT_SECRET = 'quiz-test-secret'
  process.env.AI_SERVICE_KEY = 'quiz-test-service-key'
  const quizzes = []
  const attempts = []
  const docId = '123e4567-e89b-42d3-a456-426614174000'
  const questions = [{
    prompt: 'Which timer can reset stalled firmware?',
    options: ['RTC', 'Watchdog', 'PWM', 'ADC'],
    correctIndex: 1,
    explanation: 'A watchdog resets firmware that fails to refresh it.',
    sourcePage: 2,
  }]
  const pdf = { id: docId, resource: { title: 'Embedded notes', fileUrl: 'https://example.test/notes.pdf' } }
  prisma.course.findUnique = async ({ where }) => where.id === 'course' ? { id: where.id } : null
  prisma.aIDocument.findFirst = async ({ where }) => (
    where.id === docId && where.resource.courseId === 'course' &&
    (!where.ownerId || where.ownerId === 'faculty') ? pdf : null
  )
  prisma.quiz.create = async ({ data }) => {
    const record = { ...data, id: 'quiz', publishedAt: null }
    quizzes.push(record)
    return record
  }
  const matches = (quiz, where) => (
    (!where.id || quiz.id === where.id) &&
    (!where.courseId || quiz.courseId === where.courseId) &&
    (!where.authorId || quiz.authorId === where.authorId) &&
    (where.publishedAt !== null || quiz.publishedAt === null) &&
    (!where.publishedAt || quiz.publishedAt !== null) &&
    (!where.course || where.course.enrollments.some.userId === 'enrolled')
  )
  prisma.quiz.findFirst = async ({ where }) => quizzes.find(quiz => matches(quiz, where))
  prisma.quiz.findMany = async ({ where }) => quizzes.filter(quiz => matches(quiz, where))
  prisma.quiz.updateMany = async ({ where, data }) => {
    const quiz = quizzes.find(quiz => matches(quiz, where))
    if (quiz) Object.assign(quiz, data)
    return { count: quiz ? 1 : 0 }
  }
  prisma.quizAttempt.findFirst = async ({ where }) =>
    attempts.findLast(attempt => attempt.studentId === where.studentId && attempt.quizId === where.quizId) ?? null
  prisma.quizAttempt.create = async ({ data }) => attempts.push({ ...data, createdAt: new Date() })

  const app = express()
  app.use(express.json())
  app.use('/api/quizzes', routes)
  app.post('/api/ai/quiz-draft', (req, res) => {
    assert.equal(req.get('X-AI-Service-Key'), process.env.AI_SERVICE_KEY)
    assert.equal(req.body.document_id, docId)
    return res.json({ questions })
  })
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${server.address().port}`

  const request = (path, userId, role, method = 'GET', body) =>
    fetch(process.env.AI_SERVICE_URL + '/api/quizzes' + path, {
      method,
      headers: {
        Authorization: `Bearer ${jwt.sign({ userId, role }, process.env.JWT_SECRET)}`,
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })

  const source = { courseId: 'course', documentId: docId }
  assert.equal((await request('/generate', 'student', 'STUDENT', 'POST', source)).status, 403)
  assert.equal((await request('/generate', 'other-faculty', 'FACULTY', 'POST', source)).status, 404)
  const generated = await request('/generate', 'faculty', 'FACULTY', 'POST', source)
  assert.equal(generated.status, 200)
  const draft = { ...(await generated.json()).data, courseId: 'course' }
  assert.equal((await request('', 'faculty', 'FACULTY', 'POST', draft)).status, 201)
  assert.equal((await request('/quiz', 'enrolled', 'STUDENT')).status, 404)
  assert.equal((await request('/quiz', 'other-faculty', 'FACULTY', 'PATCH', { ...draft, publish: true })).status, 404)
  assert.equal((await request('/quiz', 'faculty', 'FACULTY', 'PATCH', { ...draft, publish: true })).status, 200)
  assert.equal((await request('/quiz', 'faculty', 'FACULTY', 'PATCH', { ...draft, publish: false })).status, 404)
  assert.equal((await request('/quiz', 'outsider', 'STUDENT')).status, 404)

  const view = (await (await request('/quiz', 'enrolled', 'STUDENT')).json()).data
  assert.deepEqual(view.questions, [{ prompt: questions[0].prompt, options: questions[0].options }])
  assert.equal((await request('/quiz/attempts', 'outsider', 'STUDENT', 'POST', { answers: [1] })).status, 404)
  const attempt = await request('/quiz/attempts', 'enrolled', 'STUDENT', 'POST', { answers: [0, 1] })
  assert.equal(attempt.status, 400)
  for (const answer of [0, 1]) {
    const response = await request('/quiz/attempts', 'enrolled', 'STUDENT', 'POST', { answers: [answer] })
    assert.equal(response.status, 201)
    const result = (await response.json()).data
    assert.equal(result.score, answer)
    assert.equal(result.review[0].sourcePage, 2)
    assert.equal(result.sourceUrl, pdf.resource.fileUrl)
  }
  const revisited = (await (await request('/quiz', 'enrolled', 'STUDENT')).json()).data
  assert.equal(revisited.latestAttempt.score, 1)
})
