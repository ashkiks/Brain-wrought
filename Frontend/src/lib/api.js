import axios from 'axios'
import { useAuthStore } from '../store/authStore.ts'

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
const authStore = { getState: (...args) => useAuthStore.getState(...args) }
let redirectingForUnauthorized = false

export class ApiCapabilityError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ApiCapabilityError'
  }
}

export const api = axios.create({ baseURL: API_BASE_URL })

function redirectAfterUnauthorized() {
  authStore.getState().logout()
  if (typeof window !== 'undefined' && !['/login', '/register'].includes(window.location.pathname) && !redirectingForUnauthorized) {
    redirectingForUnauthorized = true
    window.location.assign('/login')
  }
}

api.interceptors.request.use((config) => {
  const token = authStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use((response) => {
  redirectingForUnauthorized = false
  return response
}, (error) => {
  const status = error?.response?.status
  const requestUrl = error?.config?.url || ''
  const isAuthRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')
  if (status === 401 && !isAuthRequest) redirectAfterUnauthorized()
  if (!error?.response && error?.code !== 'ERR_CANCELED') {
    error.message = 'Can’t reach the Brain-wrought API. Check that the backend is running at http://localhost:8081.'
  } else if (error?.response?.data?.message) {
    error.message = error.response.data.message
  } else if (status === 404 || status === 405) {
    error = new ApiCapabilityError(`This API operation is not available yet (${status}).`)
  }
  return Promise.reject(error)
})

function unwrap(payload) {
  return payload?.data ?? payload
}

function chatRequestBody({ query, documentId, conversationId, topK }) {
  return {
    question: query,
    ...(documentId ? { documentId } : {}),
    ...(topK !== undefined ? { topK } : {}),
    ...(conversationId ? { conversationId } : {}),
  }
}

export const authApi = {
  async login(username, password) {
    return (await api.post('/auth/login', { username, password })).data
  },
  async register(username, email, password) {
    return (await api.post('/auth/register', { username, email, password })).data
  },
}

export const documentApi = {
  async upload(file, onProgress = () => {}) {
    const formData = new FormData()
    formData.append('file', file)
    const response = await api.post('/documents/upload', formData, {
      onUploadProgress: (event) => {
        if (event.total) onProgress(Math.min(82, Math.round((event.loaded / event.total) * 82)), 'Uploading')
      },
    })
    onProgress(88, 'Processing and indexing')
    onProgress(100, 'Indexed')
    return unwrap(response.data)
  },
  async uploadMultiple(files) {
    const formData = new FormData()
    files.forEach((file) => formData.append('files', file))
    return unwrap((await api.post('/documents/upload-multiple', formData)).data)
  },
  async getMine() {
    return unwrap((await api.get('/documents/user')).data)
  },
  async getById(documentId) {
    return unwrap((await api.get(`/documents/${encodeURIComponent(documentId)}`)).data)
  },
  async remove(documentId) {
    return unwrap((await api.delete(`/documents/${encodeURIComponent(documentId)}`)).data)
  },
}

export async function uploadDocument(file, onProgress = () => {}) {
  return documentApi.upload(file, onProgress)
}

export async function listDocuments() {
  return documentApi.getMine()
}

export async function askQuestion({ query, documentId, conversationId, topK = 5, signal }) {
  const response = await api.post('/chat/query', chatRequestBody({ query, documentId, conversationId, topK }), { signal })
  const data = unwrap(response.data)
  if (!data || typeof data !== 'object' || typeof data.answer !== 'string') {
    throw new ApiCapabilityError('The chat endpoint did not return an answer in the expected format.')
  }
  return data
}

async function readPlainTextStream(response, onToken) {
  const reader = response.body?.getReader()
  if (!reader) {
    const answer = await response.text()
    if (answer) onToken(answer)
    return answer
  }
  const decoder = new TextDecoder()
  let answer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      const token = decoder.decode(value, { stream: true })
      if (token) {
        answer += token
        onToken(token)
      }
    }
    const finalToken = decoder.decode()
    if (finalToken) {
      answer += finalToken
      onToken(finalToken)
    }
  } finally {
    reader.releaseLock()
  }
  return answer
}

export async function streamQuestion({ query, documentId, conversationId, topK = 5, signal, onToken = () => {}, onFallback = () => {} }) {
  const fallbackToQuery = async () => {
    onFallback()
    return askQuestion({ query, documentId, conversationId, topK, signal })
  }
  try {
    const token = authStore.getState().token
    const response = await fetch(`${API_BASE_URL}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(chatRequestBody({ query, documentId, conversationId, topK })),
      signal,
    })
    if (response.status === 401) {
      redirectAfterUnauthorized()
      throw new Error('Your session has expired. Please sign in again.')
    }
    if (!response.ok || !response.body?.getReader) {
      if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
      return fallbackToQuery()
    }
    const answer = await readPlainTextStream(response, onToken)
    if (!answer) return fallbackToQuery()
    return { answer, conversationId, citations: [] }
  } catch (error) {
    if (error?.name === 'AbortError' || signal?.aborted || error?.message?.includes('session has expired')) throw error
    return fallbackToQuery()
  }
}

export async function searchChunks({ query, documentId, topK = 8, similaritySearch = 0.65, signal }) {
  const response = await api.post('/chat/search/similarity', {
    query,
    ...(documentId ? { documentId } : {}),
    topK,
    similaritySearch,
  }, { signal })
  return unwrap(response.data)
}

export async function getDocumentDetails(documentId) {
  return documentApi.getById(documentId)
}

export async function deleteDocument(documentId) {
  return documentApi.remove(documentId)
}