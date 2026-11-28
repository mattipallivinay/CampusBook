import axios from 'axios'
import { BACKEND_API_URL } from '../config/api'

export interface Resource {
  id: string
  title: string
  description: string | null
  type: string
  fileUrl: string
  fileName: string
  createdAt: string
  aiDocument: { id: string } | null
  course: { id: string; title: string; code: string }
  uploader: { name: string; role: string }
}

export async function getResources(courseId: string | null, signal: AbortSignal) {
  const path = courseId ? `/resources/course/${encodeURIComponent(courseId)}` : '/resources'
  const response = await axios.get<{ data: Resource[] }>(BACKEND_API_URL + path, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
    signal,
  })
  return response.data.data
}
