import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '../config/prisma.js'
import { authenticateToken, type AuthRequest } from '../middleware/auth.middleware.js'
import { authorizeRoles } from '../middleware/role.middleware.js'
import { aiService } from '../services/ai.service.js'

const router = Router()
const staff = authorizeRoles('FACULTY', 'ADMIN')
const student = authorizeRoles('STUDENT')
const question = z.object({
  prompt: z.string().trim().min(1).max(600),
  options: z.array(z.string().trim().min(1).max(300)).length(4)
    .refine(options => new Set(options.map(option => option.toLowerCase())).size === 4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).max(1500),
  sourcePage: z.number().int().positive().optional(),
})
const draft = z.object({
  title: z.string().trim().min(1).max(120),
  questions: z.array(question).min(1).max(20),
})

function authorScope(user: NonNullable<AuthRequest['user']>): Prisma.QuizWhereInput {
  return user.role === 'ADMIN' ? {} : { authorId: user.userId }
}

function studentScope(studentId: string): Prisma.QuizWhereInput {
  return { publishedAt: { not: null }, course: { enrollments: { some: { userId: studentId } } } }
}

router.use(authenticateToken)

router.get('/', async (req: AuthRequest, res) => {
  const user = req.user!
  const courseId = typeof req.query.course === 'string' ? req.query.course : undefined
  const quizzes = await prisma.quiz.findMany({
    where: {
      ...(courseId ? { courseId } : {}),
      ...(user.role === 'STUDENT' ? studentScope(user.userId) : authorScope(user)),
    },
    select: { id: true, title: true, courseId: true, publishedAt: true, course: { select: { title: true } } },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ data: quizzes })
})

router.post('/generate', staff, async (req: AuthRequest, res) => {
  const input = z.object({ courseId: z.string().min(1), documentId: z.string().uuid() }).safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Choose a course PDF.' })

  const document = await prisma.aIDocument.findFirst({
    where: {
      id: input.data.documentId,
      ...(req.user!.role === 'ADMIN' ? {} : { ownerId: req.user!.userId }),
      resource: { courseId: input.data.courseId, aiIndexStatus: 'READY' },
    },
    include: { resource: { select: { title: true } } },
  })
  if (!document?.resource) return res.status(404).json({ message: 'Indexed course PDF not found.' })

  try {
    const response = await aiService().post('/quiz-draft', { document_id: document.id })
    const content = draft.parse({
      title: `${document.resource.title.slice(0, 110)} quiz`,
      questions: response.data.questions,
    })
    return res.json({ data: { ...content, sourceDocumentId: document.id } })
  } catch {
    return res.status(502).json({ message: 'Could not generate a draft from this PDF. You can enter questions manually.' })
  }
})

router.post('/', staff, async (req: AuthRequest, res) => {
  const input = draft.extend({ courseId: z.string().min(1), sourceDocumentId: z.string().uuid().optional() }).safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Enter a title and complete each question with four distinct options and an explanation.' })
  const course = await prisma.course.findUnique({ where: { id: input.data.courseId }, select: { id: true } })
  if (!course) return res.status(404).json({ message: 'Course not found.' })

  if (input.data.sourceDocumentId && !await prisma.aIDocument.findFirst({
    where: {
      id: input.data.sourceDocumentId,
      ...(req.user!.role === 'ADMIN' ? {} : { ownerId: req.user!.userId }),
      resource: { courseId: input.data.courseId, aiIndexStatus: 'READY' },
    },
    select: { id: true },
  })) return res.status(400).json({ message: 'The source PDF is unavailable.' })

  const quiz = await prisma.quiz.create({
    data: { ...input.data, sourceDocumentId: input.data.sourceDocumentId ?? null, authorId: req.user!.userId },
  })
  return res.status(201).json({ data: quiz })
})

router.get('/:id', async (req: AuthRequest, res) => {
  const user = req.user!
  const quiz = await prisma.quiz.findFirst({
    where: {
      id: String(req.params.id),
      ...(user.role === 'STUDENT' ? studentScope(user.userId) : authorScope(user)),
    },
  })
  if (!quiz) return res.status(404).json({ message: 'Quiz not found.' })
  if (user.role !== 'STUDENT') return res.json({ data: quiz })
  const latestAttempt = await prisma.quizAttempt.findFirst({
    where: { quizId: quiz.id, studentId: user.userId },
    orderBy: { createdAt: 'desc' },
    select: { score: true, createdAt: true },
  })
  const questions = z.array(question).parse(quiz.questions).map(({ prompt, options }) => ({ prompt, options }))
  return res.json({ data: { id: quiz.id, title: quiz.title, questions, latestAttempt } })
})

router.patch('/:id', staff, async (req: AuthRequest, res) => {
  const input = draft.extend({ publish: z.boolean() }).safeParse(req.body)
  if (!input.success) return res.status(400).json({ message: 'Complete all questions before saving.' })
  const { publish, ...content } = input.data
  const result = await prisma.quiz.updateMany({
    where: { id: String(req.params.id), publishedAt: null, ...authorScope(req.user!) },
    data: { ...content, ...(publish ? { publishedAt: new Date() } : {}) },
  })
  if (!result.count) return res.status(404).json({ message: 'Editable draft not found.' })
  return res.json({ success: true })
})

router.post('/:id/attempts', student, async (req: AuthRequest, res) => {
  const answers = z.array(z.number().int().min(0).max(3)).min(1).max(20).safeParse(req.body.answers)
  if (!answers.success) return res.status(400).json({ message: 'Choose an answer for every question.' })
  const quiz = await prisma.quiz.findFirst({
    where: { id: String(req.params.id), ...studentScope(req.user!.userId) },
  })
  if (!quiz) return res.status(404).json({ message: 'Quiz not found.' })

  const questions = z.array(question).parse(quiz.questions)
  if (answers.data.length !== questions.length) return res.status(400).json({ message: 'Choose an answer for every question.' })
  const review = questions.map(({ correctIndex, explanation, sourcePage }, index) => ({
    correctIndex, explanation, sourcePage, isCorrect: answers.data[index] === correctIndex,
  }))
  const score = review.filter(item => item.isCorrect).length
  await prisma.quizAttempt.create({
    data: { quizId: quiz.id, studentId: req.user!.userId, answers: answers.data, score },
  })
  const source = quiz.sourceDocumentId ? await prisma.aIDocument.findFirst({
    where: { id: quiz.sourceDocumentId, resource: { courseId: quiz.courseId } },
    select: { resource: { select: { fileUrl: true } } },
  }) : null
  return res.status(201).json({ data: { score, total: questions.length, review, sourceUrl: source?.resource?.fileUrl ?? null } })
})

export default router
