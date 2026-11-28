
import { Request, Response } from 'express'
import prisma from '../config/prisma.js'
import { accessibleDocuments } from '../services/aiDocument.service.js'
import { aiService } from '../services/ai.service.js'

interface AuthRequest extends Request {
  user?: {
    userId: string
    role: string
  }
}

function documentsForCourse(courseId: string, user: NonNullable<AuthRequest['user']>) {
  return { resource: { courseId, aiIndexStatus: 'READY' as const }, ...accessibleDocuments(user) }
}

// Create a new conversation
export const createConversation = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId = req.user?.userId
    const { title, documentId, courseId } = req.body

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      })
    }

    const hasDocument = typeof documentId === 'string' && Boolean(documentId)
    const hasCourse = typeof courseId === 'string' && Boolean(courseId)
    if (hasDocument === hasCourse) {
      return res.status(400).json({ success: false, message: 'Choose one PDF or course' })
    }

    const available = await prisma.aIDocument.findFirst({
      where: hasCourse
        ? documentsForCourse(courseId, req.user!)
        : { id: documentId, ...accessibleDocuments(req.user!) },
      select: { id: true },
    })
    if (!available) {
      return res.status(404).json({ success: false, message: 'No accessible PDFs for this selection' })
    }

    const conversation = await prisma.aIConversation.create({
      data: {
        userId,
        title: (typeof title === 'string' && title.trim()) || 'New Chat',
        documentId: hasDocument ? available.id : null,
        courseId: hasCourse ? courseId : null,
      },
    })

    return res.status(201).json({
      success: true,
      conversation,
    })
  } catch (error) {
    console.error('Create conversation error:', error)
    return res.status(500).json({
      success: false,
      message: 'Failed to create conversation',
    })
  }
}

// Get all conversations belonging to the logged-in user
export const getConversations = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId = req.user?.userId

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      })
    }

    const conversations = await prisma.aIConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    return res.status(200).json({
      success: true,
      conversations,
    })
  } catch (error) {
    console.error('Get conversations error:', error)
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve conversations',
    })
  }
}

// Get one conversation with its messages
export const getConversationById = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId = req.user?.userId
    const id = req.params.id

    if (typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Invalid conversation ID',
      })
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      })
    }

    const conversation = await prisma.aIConversation.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    })

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      })
    }

    return res.status(200).json({
      success: true,
      conversation,
    })
  } catch (error) {
    console.error('Get conversation error:', error)
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve conversation',
    })
  }
}

// Delete a conversation
export const deleteConversation = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId = req.user?.userId
    const id = req.params.id

if (typeof id !== 'string') {
  return res.status(400).json({
    success: false,
    message: 'Invalid conversation ID',
  })
}

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      })
    }

    const result = await prisma.aIConversation.deleteMany({
      where: {
        id,
        userId,
      },
    })

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Conversation deleted successfully',
    })
  } catch (error) {
    console.error('Delete conversation error:', error)
    return res.status(500).json({
      success: false,
      message: 'Failed to delete conversation',
    })
  }
}

export const sendMessage = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const userId = req.user?.userId
    const id = req.params.id
    const { question } = req.body

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      })
    }

    if (typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Invalid conversation ID',
      })
    }

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Question is required',
      })
    }

    const conversation = await prisma.aIConversation.findFirst({
      where: { id, userId },
    })

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found',
      })
    }

    const documents = conversation.courseId
      ? await prisma.aIDocument.findMany({
          where: documentsForCourse(conversation.courseId, req.user!),
          select: { id: true, filename: true },
        })
      : conversation.documentId
        ? await prisma.aIDocument.findMany({
            where: { id: conversation.documentId, ...accessibleDocuments(req.user!) },
            select: { id: true, filename: true },
          })
        : []

    if (!documents.length) {
      return res.status(404).json({
        success: false,
        message: 'No accessible PDFs are available for this chat.',
      })
    }

    const userMessage = await prisma.aIMessage.create({
      data: {
        conversationId: id,
        role: 'USER',
        content: question.trim(),
      },
    })

    try {
      const aiResponse = await aiService().post(
        conversation.courseId ? '/ask-course' : '/ask',
        {
          question: question.trim(),
          ...(conversation.courseId
            ? { documents: documents.map(({ id, filename }) => ({ id, filename })) }
            : { document_id: documents[0]!.id }),
        }
      )

      const answer = aiResponse.data?.data?.answer

      if (typeof answer !== 'string' || !answer.trim()) {
        throw new Error('AI service returned an invalid answer')
      }

      const rawSources: unknown = aiResponse.data?.data?.sources
      const sources = new Map<string, { page_number: number; document_id?: string }>()
      if (Array.isArray(rawSources)) {
        for (const source of rawSources) {
          const page = source?.page_number
          if (!Number.isInteger(page) || page < 1) continue
          if (conversation.courseId) {
            const documentId = source?.document_id
            if (documents.some(document => document.id === documentId)) {
              sources.set(`${documentId}:${page}`, { page_number: page, document_id: documentId })
            }
          } else {
            sources.set(String(page), { page_number: page })
          }
        }
      }
      const citations = [...sources.values()]

      const assistantMessage = await prisma.aIMessage.create({
        data: {
          conversationId: id,
          role: 'ASSISTANT',
          content: answer,
          sources: citations,
        },
      })

      await prisma.aIConversation.update({
        where: { id },
        data: {
          updatedAt: new Date(),
          ...(conversation.title === 'New Chat'
            ? { title: question.trim().slice(0, 60) }
            : {}),
        },
      })

      return res.status(200).json({
        success: true,
        messages: [userMessage, assistantMessage],
        answer,
        sources: citations,
      })
    } catch {
      console.error('AI response failed for conversation', id)

      return res.status(502).json({
        success: false,
        message: 'AI service could not generate a response. Please try again.',
        userMessage,
      })
    }
  } catch (error) {
    console.error('Send message error:', error)

    return res.status(500).json({
      success: false,
      message: 'Failed to send message',
    })
  }
}
