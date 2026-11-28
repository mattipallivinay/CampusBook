import type { Prisma } from '@prisma/client'
import type { AuthRequest } from '../middleware/auth.middleware.js'
import { aiService } from './ai.service.js'

export function accessibleDocuments(user: NonNullable<AuthRequest['user']>): Prisma.AIDocumentWhereInput {
  return {
    OR: [
      { ownerId: user.userId },
      user.role === 'ADMIN'
        ? { resource: { isNot: null } }
        : { resource: { course: { enrollments: { some: { userId: user.userId } } } } },
    ],
  }
}

export async function indexPdf(id: string, file: Express.Multer.File) {
  const form = new FormData()
  form.append('document_id', id)
  form.append('file', new Blob([new Uint8Array(file.buffer)], { type: 'application/pdf' }), file.originalname)
  const { data } = await aiService().post<{ total_pages: number; total_chunks: number }>('/upload', form)
  return { totalPages: data.total_pages, totalChunks: data.total_chunks }
}

export async function discardPdfIndex(id: string) {
  try {
    await aiService().delete(`/documents/${id}`)
  } catch {
    console.error('AI index cleanup failed for document', id)
  }
}
