const assert = require('node:assert/strict')
const { once } = require('node:events')
const { test } = require('node:test')
const express = require('express')
const jwt = require('jsonwebtoken')

const prisma = require('../dist/config/prisma.js').default
const documentRoutes = require('../dist/routes/aiDocument.routes.js').default
const conversationRoutes = require('../dist/routes/conversation.routes.js').default

test('document and chat routes isolate two accounts', async (t) => {
  process.env.JWT_SECRET = 'test-only-jwt-secret'
  process.env.AI_SERVICE_KEY = 'test-only-service-key'
  const documents = []
  const conversations = []
  const courseDocumentId = 'course-pdf'
  let enrolled = true
  const coursePdf = {
    id: courseDocumentId,
    ownerId: 'faculty',
    resourceId: 'resource',
    resource: {
      title: 'Lecture notes',
      fileUrl: 'https://example.test/lecture.pdf',
      courseId: 'course-one',
      course: { id: 'course-one', title: 'Example course' },
      aiIndexStatus: 'READY',
    },
    filename: 'lecture.pdf',
    createdAt: new Date(),
  }
  const matches = (row, where) => Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(condition => matches(row, condition))
    if (key === 'resource') {
      if (value.isNot === null) return Boolean(row.resourceId)
      if (value.courseId) {
        return row.resource?.courseId === value.courseId && row.resource.aiIndexStatus === value.aiIndexStatus
      }
      return row.resourceId && enrolled && value.course.enrollments.some.userId === 'alice'
    }
    return row[key] === value
  })
  const ai = express()
  ai.use((req, res, next) => {
    if (req.get('X-AI-Service-Key') !== process.env.AI_SERVICE_KEY) return res.sendStatus(401)
    next()
  })
  ai.post('/api/ai/upload', (req, res) => res.json({ total_pages: 1, total_chunks: 1 }))
  ai.use(express.json())
  ai.post('/api/ai/ask', (req, res) => res.json({ data: { answer: 'Example answer', sources: [{ page_number: 2 }, { page_number: 2 }] } }))
  ai.post('/api/ai/ask-course', (req, res) => {
    const ids = req.body.documents.map(document => document.id)
    if (ids.join(',') !== 'course-pdf,another-course-pdf') return res.sendStatus(400)
    res.json({ data: {
      answer: 'Combined answer',
      sources: [...ids, 'unrelated'].map(id => ({ document_id: id, page_number: 2 })),
    } })
  })
  ai.delete('/api/ai/documents/:id', (req, res) => res.sendStatus(204))
  const aiServer = ai.listen(0, '127.0.0.1')
  t.after(() => aiServer.close())
  await once(aiServer, 'listening')
  process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiServer.address().port}`

  prisma.aIDocument.create = async ({ data }) => {
    const row = { ...data, resourceId: null, createdAt: new Date() }
    documents.push(row)
    return row
  }
  prisma.aIDocument.findMany = async ({ where }) => documents.filter(row => matches(row, where))
  prisma.aIDocument.findFirst = async ({ where }) => documents.find(row => matches(row, where))
  prisma.aIDocument.deleteMany = async ({ where }) => {
    const i = documents.findIndex(row => matches(row, where))
    if (i >= 0) documents.splice(i, 1)
  }
  prisma.aIConversation.create = async ({ data }) => {
    const row = { ...data, id: data.courseId ? 'course-chat' : 'owner-chat' }
    conversations.push(row)
    return row
  }
  prisma.aIConversation.findFirst = async ({ where }) => conversations.find(row => matches(row, where))

  prisma.aIConversation.update = async () => {}
  const savedMessages = []
  prisma.aIMessage.create = async ({ data }) => {
    const row = { ...data, id: data.role }
    savedMessages.push(row)
    return row
  }

  const app = express()
  app.use(express.json())
  app.use('/api/ai', documentRoutes)
  app.use('/api/conversations', conversationRoutes)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const request = (path, user, options = {}) => fetch(origin + path, {
    ...options,
    headers: {
      ...options.headers,
      ...(user && { Authorization: `Bearer ${jwt.sign({ userId: user, role: 'STUDENT' }, process.env.JWT_SECRET)}` }),
    },
  })
  const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

  assert.equal((await request('/api/ai/documents')).status, 401)
  const form = new FormData()
  form.append('file', new Blob(['%PDF-example']), 'notes.pdf')
  const upload = await request('/api/ai/upload', 'alice', { method: 'POST', body: form })
  assert.equal(upload.status, 201)
  const { document_id: documentId } = await upload.json()
  const aliceList = await (await request('/api/ai/documents', 'alice')).json()
  const bobList = await (await request('/api/ai/documents', 'bob')).json()
  assert.deepEqual(aliceList.documents.map(row => row.document_id), [documentId])
  assert.deepEqual(bobList.documents, [])
  assert.equal((await request('/api/conversations', 'bob', json({ documentId }))).status, 404)
  assert.equal((await request('/api/conversations', 'alice', json({ documentId }))).status, 201)
  assert.equal((await request('/api/conversations/owner-chat/messages', 'bob', json({ question: 'What is this?' }))).status, 404)
  conversations.push({ id: 'legacy-chat', userId: 'bob', documentId })
  assert.equal((await request('/api/conversations/legacy-chat/messages', 'bob', json({ question: 'What is this?' }))).status, 404)
  const answer = await request('/api/conversations/owner-chat/messages', 'alice', json({ question: 'What is this?' }))
  assert.equal(answer.status, 200)
  assert.equal((await answer.json()).answer, 'Example answer')
  assert.deepEqual(savedMessages.find(row => row.role === 'ASSISTANT').sources, [{ page_number: 2 }])
  assert.equal((await request(`/api/ai/documents/${documentId}`, 'bob', { method: 'DELETE' })).status, 404)
  assert.equal((await request(`/api/ai/documents/${documentId}`, 'alice', { method: 'DELETE' })).status, 200)
  assert.equal((await request('/api/conversations/owner-chat/messages', 'alice', json({ question: 'What is this?' }))).status, 404)
  documents.push(coursePdf)
  const enrolledList = await (await request('/api/ai/documents', 'alice')).json()
  const otherList = await (await request('/api/ai/documents', 'bob')).json()
  assert.equal(enrolledList.documents[0].resource.title, 'Lecture notes')
  assert.deepEqual(otherList.documents, [])
  assert.equal((await request('/api/conversations', 'bob', json({ documentId: courseDocumentId }))).status, 404)
  assert.equal((await request('/api/conversations', 'alice', json({ documentId: courseDocumentId }))).status, 201)
  assert.equal((await request(`/api/ai/documents/${courseDocumentId}`, 'faculty', { method: 'DELETE' })).status, 404)

  documents.push({ ...coursePdf, id: 'another-course-pdf', resourceId: 'another-resource' })
  documents.push({ ...coursePdf, id: 'unrelated', resource: { ...coursePdf.resource, courseId: 'course-two' } })
  assert.equal((await request('/api/conversations', 'bob', json({ courseId: 'course-one' }))).status, 404)
  assert.equal((await request('/api/conversations', 'alice', json({ courseId: 'course-one' }))).status, 201)
  const courseAnswer = await request('/api/conversations/course-chat/messages', 'alice', json({ question: 'Compare both PDFs.' }))
  assert.equal(courseAnswer.status, 200)
  const citations = [
    { document_id: 'course-pdf', page_number: 2 },
    { document_id: 'another-course-pdf', page_number: 2 },
  ]
  assert.deepEqual((await courseAnswer.json()).sources, citations)
  assert.deepEqual(savedMessages.at(-1).sources, citations)
  enrolled = false
  assert.equal((await request('/api/conversations/course-chat/messages', 'alice', json({ question: 'Compare both PDFs.' }))).status, 404)

})
