import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

class MemoryStorage {
  values = new Map()

  get length() { return this.values.size }
  key(index) { return [...this.values.keys()][index] ?? null }
  getItem(key) { return this.values.get(key) ?? null }
  setItem(key, value) { this.values.set(key, String(value)) }
  removeItem(key) { this.values.delete(key) }
  clear() { this.values.clear() }
}

const previousStorage = globalThis.localStorage
const storage = new MemoryStorage()
globalThis.localStorage = storage
const [{ conversationApi }, { useAuthStore }] = await Promise.all([
  import('./conversationApi.ts'),
  import('../store/authStore.ts'),
])
const { useConversationStore } = await import('../store/conversationStore.ts')

afterEach(() => {
  useConversationStore.getState().reset()
  useAuthStore.setState({ user: null, token: null, isLoading: false })
  storage.clear()
  globalThis.localStorage = previousStorage
})

test('conversation history and messages are isolated by user and logout clears only that user namespace', async () => {
  globalThis.localStorage = storage
  const firstUserConversation = {
    id: 'conversation-a',
    title: 'First user notes',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:05:00.000Z',
  }
  useAuthStore.setState({ user: { id: 101, username: 'first', email: 'first@example.test', role: 'USER' } })
  await conversationApi.saveConversation(firstUserConversation)
  await conversationApi.saveMessages('conversation-a', [{
    id: 'message-a',
    messageType: 'USER',
    content: 'Private question',
    createdAt: '2026-01-01T10:00:00.000Z',
  }])
  conversationApi.setActive('conversation-a')

  useAuthStore.setState({ user: { id: 202, username: 'second', email: 'second@example.test', role: 'USER' } })
  assert.deepEqual(await conversationApi.list(), [])
  assert.deepEqual(await conversationApi.getMessages('conversation-a'), [])
  await conversationApi.saveConversation({ ...firstUserConversation, id: 'conversation-b', title: 'Second user notes' })

  useAuthStore.setState({ user: { id: 101, username: 'first', email: 'first@example.test', role: 'USER' } })
  assert.deepEqual(await conversationApi.list(), [firstUserConversation])
  assert.equal((await conversationApi.getMessages('conversation-a'))[0].content, 'Private question')
  useAuthStore.getState().logout()

  assert.equal(storage.getItem('brainwrought:101:conversations'), null)
  assert.equal(storage.getItem('brainwrought:101:messages:conversation-a'), null)
  assert.notEqual(storage.getItem('brainwrought:202:conversations'), null)
})

test('new chats persist separately and reload restores the active chat transcript', async () => {
  globalThis.localStorage = storage
  useAuthStore.setState({ user: { id: 303, username: 'reader', email: 'reader@example.test', role: 'USER' } })
  const firstId = useConversationStore.getState().newChat()
  useConversationStore.getState().appendMessage({
    id: 'question-1',
    role: 'user',
    content: 'First chat question',
    createdAt: '2026-02-01T10:00:00.000Z',
  })
  const secondId = useConversationStore.getState().newChat()
  useConversationStore.getState().appendMessage({
    id: 'question-2',
    role: 'user',
    content: 'Second chat question',
    createdAt: '2026-02-01T10:01:00.000Z',
  })
  await useConversationStore.getState().selectChat(firstId)

  useConversationStore.getState().reset()
  await useConversationStore.getState().loadChats()

  const state = useConversationStore.getState()
  assert.equal(state.chats.length, 2)
  assert.equal(state.activeChatId, firstId)
  assert.notEqual(firstId, secondId)
  assert.equal(state.messages[0].content, 'First chat question')
})