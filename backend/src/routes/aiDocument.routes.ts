import { randomUUID } from 'node:crypto'
import axios from 'axios'
import { Router } from 'express'
import multer from 'multer'
import prisma from '../config/prisma.js'
import { authenticateToken, type AuthRequest } from '../middleware/auth.middleware.js'
import { aiService } from '../services/ai.service.js'
import { accessibleDocuments, discardPdfIndex, indexPdf } from '../services/aiDocument.service.js'

const router = Router()
const upload = multer({ limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } })

function serializeDocument(document: {
  id: string
  filename: string
  totalPages: number
  totalChunks: number
  resource?: { fileUrl: string; title: string; course: { id: string; title: string } } | null
  createdAt: Date
}) {
  return {
    document_id: document.id,
    filename: document.filename,
    total_pages: document.totalPages,
    total_chunks: document.totalChunks,
    uploaded_at: document.createdAt.toISOString(),
    resource: document.resource ?? null,
  }
}

router.use(authenticateToken)

router.get('/documents', async (req: AuthRequest, res) => {
  const rows = await prisma.aIDocument.findMany({
    where: accessibleDocuments(req.user!),
    include: { resource: { select: { title: true, fileUrl: true, course: { select: { id: true, title: true } } } } },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ success: true, documents: rows.map(serializeDocument) })
})

router.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      res.status(tooLarge ? 413 : 400).json({
        message: tooLarge ? 'PDF files must be 10 MB or smaller' : 'Upload one PDF file',
      })
      return
    }
    next(error)
  })
}, async (req: AuthRequest, res) => {
  const file = req.file
  if (!file || !file.originalname.toLowerCase().endsWith('.pdf') ||
      file.buffer.subarray(0, 5).toString() !== '%PDF-') {
    return res.status(400).json({ message: 'Upload a valid PDF file' })
  }

  const id = randomUUID()
  try {
    const metadata = await indexPdf(id, file)
    const row = await prisma.aIDocument.create({
      data: {
        id,
        ownerId: req.user!.userId,
        filename: file.originalname,
        ...metadata,
      },
    })
    return res.status(201).json({ success: true, document_id: id, document: serializeDocument(row) })
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    if (status === 400 || status === 413 || status === 422) {
      return res.status(status).json({ message: 'Upload a readable PDF with at most 200 pages and 10 MB' })
    }
    await discardPdfIndex(id)
    return res.status(502).json({ message: 'Could not index the PDF. Please try again.' })
  }
})

router.delete('/documents/:id', async (req: AuthRequest, res) => {
  const id = req.params.id
  if (typeof id !== 'string') return res.sendStatus(404)
  const ownerId = req.user!.userId
  const row = await prisma.aIDocument.findFirst({ where: { id, ownerId, resourceId: null } })
  if (!row) return res.status(404).json({ message: 'Document not found' })

  try {
    await aiService().delete(`/documents/${row.id}`)
  } catch {
    return res.status(502).json({ message: 'Could not remove the document. Please try again.' })
  }
  await prisma.aIDocument.deleteMany({ where: { id: row.id, ownerId, resourceId: null } })
  return res.json({ success: true, document_id: row.id })
})

export default router
