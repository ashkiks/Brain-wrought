import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { api, askQuestion, authApi, documentApi, getDocumentDetails, searchChunks, streamQuestion } from './api.js'
import { useAuthStore } from '../store/authStore.ts'

const originalFetch = globalThis.fetch
const originalAdapter = api.defaults.adapter

function setAdapter(handler) {
  api.defaults.adapter = async (config) => {
    const result = await handler(config)
    return {
      data: result.data,
      status: result.status || 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {},
    }
  }
}

function parsedBody(config) {
  return typeof config.data === 'string' ? JSON.parse(config.data) : config.data
}

afterEach(() => {
  globalThis.fetch = originalFetch
  api.defaults.adapter = originalAdapter
  useAuthStore.setState({ user: null, token: null, isLoading: false })
})

test('chat requests use the backend query route and DTO field names', async () => {
  let request
  setAdapter(async (config) => {
    request = config
    return { data: { success: true, data: { answer: 'Found it', conversationId: 'conversation-1', citations: [] } } }
  })
  useAuthStore.setState({ token: 'access-token' })

  const result = await askQuestion({ query: 'What is the deadline?', documentId: 'doc-1', conversationId: 'conversation-1' })

  assert.equal(request.url, '/chat/query')
  assert.equal(request.headers.Authorization, 'Bearer access-token')
  assert.deepEqual(parsedBody(request), {
    question: 'What is the deadline?',
    documentId: 'doc-1',
    topK: 5,
    conversationId: 'conversation-1',
  })
  assert.equal(result.answer, 'Found it')
})

test('streamed chat manually authorizes raw fetch and yields plain text chunks', async () => {
  const requests = []
  const tokens = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('Hello '))
        controller.enqueue(new TextEncoder().encode('world'))
        controller.close()
      },
    }), { headers: { 'Content-Type': 'text/plain' } })
  }
  useAuthStore.setState({ token: 'stream-token' })

  const result = await streamQuestion({
    query: 'Summarize this',
    documentId: 'doc-2',
    conversationId: 'conversation-2',
    onToken: (token) => tokens.push(token),
  })

  assert.equal(requests[0].url, '/api/v1/chat/stream')
  assert.equal(requests[0].options.headers.Authorization, 'Bearer stream-token')
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    question: 'Summarize this',
    documentId: 'doc-2',
    topK: 5,
    conversationId: 'conversation-2',
  })
  assert.deepEqual(tokens, ['Hello ', 'world'])
  assert.equal(result.answer, 'Hello world')
})

test('streaming falls back to the axios query endpoint when unavailable', async () => {
  let streamUrl
  let queryRequest
  globalThis.fetch = async (url, options) => {
    streamUrl = url
    return new Response('Not found', { status: 404 })
  }
  setAdapter(async (config) => {
    queryRequest = config
    return { data: { success: true, data: { answer: 'A new answer', citations: [] } } }
  })

  const result = await streamQuestion({ query: 'What changed?' })

  assert.equal(streamUrl, '/api/v1/chat/stream')
  assert.equal(queryRequest.url, '/chat/query')
  assert.deepEqual(parsedBody(queryRequest), { question: 'What changed?', topK: 5 })
  assert.equal(result.answer, 'A new answer')
})

test('streaming falls back to query after a partial plain-text stream failure', async () => {
  const receivedTokens = []
  let queryRequest
  let fallbackCalled = false
  globalThis.fetch = async (url) => {
    if (url.endsWith('/chat/stream')) {
      let sentToken = false
      const body = new ReadableStream({
        pull(controller) {
          if (!sentToken) {
            sentToken = true
            controller.enqueue(new TextEncoder().encode('partial'))
          } else {
            controller.error(new Error('Stream connection lost'))
          }
        },
      })
      return new Response(body, { headers: { 'Content-Type': 'text/plain' } })
    }
    throw new Error('Unexpected raw fetch query')
  }
  setAdapter(async (config) => {
    queryRequest = config
    return { data: { success: true, data: { answer: 'Complete answer', citations: [{ fileName: 'guide.pdf' }] } } }
  })

  const result = await streamQuestion({
    query: 'Explain this',
    onToken: (token) => receivedTokens.push(token),
    onFallback: () => { fallbackCalled = true },
  })

  assert.equal(queryRequest.url, '/chat/query')
  assert.deepEqual(receivedTokens, ['partial'])
  assert.equal(fallbackCalled, true)
  assert.equal(result.answer, 'Complete answer')
  assert.deepEqual(result.citations, [{ fileName: 'guide.pdf' }])
})

test('semantic search uses the backend similarity route', async () => {
  let request
  setAdapter(async (config) => {
    request = config
    return { data: { success: true, data: { query: 'renewal', totalMatches: 1, matches: [] } } }
  })

  const result = await searchChunks({ query: 'renewal', documentId: null, topK: 8 })

  assert.equal(request.url, '/chat/search/similarity')
  assert.deepEqual(parsedBody(request), {
    query: 'renewal',
    topK: 8,
    similaritySearch: 0.65,
  })
  assert.equal(result.totalMatches, 1)
})

test('document details use the backend metadata route', async () => {
  let request
  setAdapter(async (config) => {
    request = config
    return { data: { success: true, data: { id: 'doc-1', file_name: 'guide.pdf', total_chunks: 3 } } }
  })

  const result = await getDocumentDetails('doc-1')

  assert.equal(request.url, '/documents/doc-1')
  assert.equal(result.file_name, 'guide.pdf')
  assert.equal(result.total_chunks, 3)
})

test('document list uses the current-user endpoint and unwraps its envelope', async () => {
  let request
  setAdapter(async (config) => {
    request = config
    return { data: { success: true, data: [{ id: 'doc-1', fileName: 'guide.pdf' }] } }
  })

  const result = await documentApi.getMine()

  assert.equal(request.url, '/documents/user')
  assert.deepEqual(result, [{ id: 'doc-1', fileName: 'guide.pdf' }])
})

test('auth endpoints use the raw request DTOs and return unwrapped JSON', async () => {
  const bodies = []
  setAdapter(async (config) => {
    bodies.push({ url: config.url, body: parsedBody(config) })
    if (config.url === '/auth/login') return { data: { accessToken: 'jwt', user: { id: 2, username: 'reader', email: 'reader@example.test', role: 'USER' } } }
    return { data: { id: 2, username: 'reader', email: 'reader@example.test', role: 'USER' } }
  })

  const login = await authApi.login('reader', 'secret')
  const registered = await authApi.register('reader', 'reader@example.test', 'secret')

  assert.deepEqual(bodies, [
    { url: '/auth/login', body: { username: 'reader', password: 'secret' } },
    { url: '/auth/register', body: { username: 'reader', email: 'reader@example.test', password: 'secret' } },
  ])
  assert.equal(login.accessToken, 'jwt')
  assert.equal(registered.username, 'reader')
})