import { create } from 'zustand'
import { conversationApi } from '../services/conversationApi.ts'
import type { ConversationMessageRecord, ConversationRecord, WorkspaceMessage } from '../types'

interface ConversationState {
  chats: ConversationRecord[]
  activeChatId: string | null
  conversationId: string | null
  messages: WorkspaceMessage[]
  streamingEnabled: boolean
  loadChats: () => Promise<void>
  newChat: () => string
  selectChat: (id: string) => Promise<void>
  deleteChat: (id: string) => Promise<void>
  appendMessage: (message: WorkspaceMessage) => void
  updateMessage: (id: string, patch: Partial<WorkspaceMessage>) => void
  removeMessage: (id: string) => void
  setConversationId: (id: string | null) => void
  setStreamingEnabled: (enabled: boolean) => void
  reset: () => void
}

const messageTypeForRole = (role: WorkspaceMessage['role']): ConversationMessageRecord['messageType'] => role.toUpperCase() as ConversationMessageRecord['messageType']
const roleForMessageType = (messageType: ConversationMessageRecord['messageType']): WorkspaceMessage['role'] => messageType.toLowerCase() as WorkspaceMessage['role']

function toStoredMessage(message: WorkspaceMessage): ConversationMessageRecord {
  const { role, ...rest } = message
  return { ...rest, messageType: messageTypeForRole(role) }
}

function fromStoredMessage(message: ConversationMessageRecord): WorkspaceMessage {
  const { messageType, ...rest } = message
  return { ...rest, role: roleForMessageType(messageType), streaming: false }
}

function persistMessages(conversationId: string, messages: WorkspaceMessage[]) {
  void conversationApi.saveMessages(conversationId, messages.map(toStoredMessage))
}

function persistConversation(conversation: ConversationRecord) {
  void conversationApi.saveConversation(conversation)
}

export const useConversationStore = create<ConversationState>((set, get) => ({
  chats: [],
  activeChatId: null,
  conversationId: null,
  messages: [],
  streamingEnabled: true,
  loadChats: async () => {
    const chats = await conversationApi.list()
    const preferredId = conversationApi.getActive()
    const activeChatId = chats.some((chat) => chat.id === preferredId) ? preferredId : chats[0]?.id || null
    const active = chats.find((chat) => chat.id === activeChatId)
    const storedMessages = activeChatId ? await conversationApi.getMessages(activeChatId) : []
    conversationApi.setActive(activeChatId)
    set({
      chats,
      activeChatId,
      conversationId: active?.conversationId || activeChatId,
      messages: storedMessages.map(fromStoredMessage),
    })
  },
  newChat: () => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const conversation: ConversationRecord = { id, title: 'New conversation', createdAt: now, updatedAt: now, conversationId: id }
    set((state) => ({ chats: [conversation, ...state.chats], activeChatId: id, conversationId: id, messages: [] }))
    conversationApi.setActive(id)
    persistConversation(conversation)
    persistMessages(id, [])
    return id
  },
  selectChat: async (id) => {
    const chat = get().chats.find((item) => item.id === id)
    if (!chat) return
    const storedMessages = await conversationApi.getMessages(id)
    set({ activeChatId: id, conversationId: chat.conversationId || id, messages: storedMessages.map(fromStoredMessage) })
    conversationApi.setActive(id)
  },
  deleteChat: async (id) => {
    await conversationApi.remove(id)
    const chats = get().chats.filter((chat) => chat.id !== id)
    const activeChatId = get().activeChatId === id ? chats[0]?.id || null : get().activeChatId
    const activeChat = chats.find((chat) => chat.id === activeChatId)
    const storedMessages = activeChatId ? await conversationApi.getMessages(activeChatId) : []
    set({ chats, activeChatId, conversationId: activeChat?.conversationId || activeChatId, messages: storedMessages.map(fromStoredMessage) })
    conversationApi.setActive(activeChatId)
  },
  appendMessage: (message) => {
    const activeChatId = get().activeChatId
    if (!activeChatId) return
    const messages = [...get().messages, { ...message, streaming: message.streaming || false }]
    const now = new Date().toISOString()
    const chat = get().chats.find((item) => item.id === activeChatId)
    const title = message.role === 'user' && chat?.title === 'New conversation' ? message.content.trim().slice(0, 76) || 'Document conversation' : chat?.title || 'Document conversation'
    const updated = { ...(chat || { id: activeChatId, createdAt: now }), title, updatedAt: now, conversationId: get().conversationId || activeChatId }
    const chats = [updated, ...get().chats.filter((item) => item.id !== activeChatId)]
    set({ messages, chats })
    persistMessages(activeChatId, messages)
    persistConversation(updated)
  },
  updateMessage: (id, patch) => {
    const messages = get().messages.map((message) => message.id === id ? { ...message, ...patch } : message)
    set({ messages })
    if (get().activeChatId) persistMessages(get().activeChatId as string, messages)
  },
  removeMessage: (id) => {
    const messages = get().messages.filter((message) => message.id !== id)
    set({ messages })
    if (get().activeChatId) persistMessages(get().activeChatId as string, messages)
  },
  setConversationId: (id) => {
    const activeChatId = get().activeChatId
    const conversation = get().chats.find((chat) => chat.id === activeChatId)
    if (activeChatId && conversation && id) {
      const updated = { ...conversation, conversationId: id, updatedAt: new Date().toISOString() }
      set({ conversationId: id, chats: [updated, ...get().chats.filter((chat) => chat.id !== activeChatId)] })
      persistConversation(updated)
    } else set({ conversationId: id })
  },
  setStreamingEnabled: (streamingEnabled) => set({ streamingEnabled }),
  reset: () => {
    set({ chats: [], activeChatId: null, conversationId: null, messages: [] })
  },
}))