import axios from 'axios'

export function aiService() {
  const serviceKey = process.env.AI_SERVICE_KEY
  if (!serviceKey) throw new Error('AI_SERVICE_KEY is not configured')

  return axios.create({
    baseURL: `${(process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '')}/api/ai`,
    headers: { 'X-AI-Service-Key': serviceKey },
    timeout: 120000,
  })
}
