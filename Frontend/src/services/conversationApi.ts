import type { ConversationMessageRecord, ConversationRecord } from '../types'
import { useAuthStore } from '../store/authStore.ts'

const conversationsKey = (userId: string | number) => `brainwrought:${userId}:conversations`
const messagesKey = (userId: string | number, conversationId: string) => `brainwrought:${userId}:messages:${conversationId}`
const activeKey = (userId: string | number) => `brainwrought:${userId}:activeConversation`

function currentUserId() {
  return useAuthStore.getState().user?.id ?? null
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Local chat history is a convenience and may be unavailable in private browsing.
  }
}

export const conversationApi = {
  async list(): Promise<ConversationRecord[]> {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return []
    return readJson<ConversationRecord[]>(conversationsKey(userId), [])
  },

  async getMessages(id: string): Promise<ConversationMessageRecord[]> {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return []
    return readJson<ConversationMessageRecord[]>(messagesKey(userId, id), [])
  },

  async remove(id: string): Promise<void> {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return
    localStorage.removeItem(messagesKey(userId, id))
    const remaining = (await this.list()).filter((conversation) => conversation.id !== id)
    writeJson(conversationsKey(userId), remaining)
    if (localStorage.getItem(activeKey(userId)) === id) localStorage.removeItem(activeKey(userId))
  },

  async saveConversation(conversation: ConversationRecord): Promise<void> {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return
    const conversations = readJson<ConversationRecord[]>(conversationsKey(userId), [])
    writeJson(conversationsKey(userId), [conversation, ...conversations.filter((item) => item.id !== conversation.id)])
  },

  async saveMessages(id: string, messages: ConversationMessageRecord[]): Promise<void> {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return
    writeJson(messagesKey(userId, id), messages)
  },

  setActive(id: string | null) {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    if (userId === null) return
    if (id) localStorage.setItem(activeKey(userId), id)
    else localStorage.removeItem(activeKey(userId))
  },

  getActive(): string | null {
    // TODO(backend): replace with real endpoint
    const userId = currentUserId()
    return userId === null ? null : localStorage.getItem(activeKey(userId))
  },
}