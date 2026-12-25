export interface UserDto {
  id: string | number
  username: string
  email: string
  role: string
}

export interface LoginResponse {
  accessToken: string
  user: UserDto
}

export interface CitationDto {
  documentId?: string
  fileName?: string
  chunkIndex?: number
  pageNumber?: number
  snippet?: string
  similarityScore?: number
  metadata?: Record<string, unknown>
}

export interface ConversationRecord {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  conversationId?: string
}

export interface ConversationMessageRecord {
  id: string
  messageType: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  createdAt: string
  documentId?: string | null
  citations?: CitationDto[]
  streaming?: boolean
  error?: boolean
  errorMessage?: string
  stopped?: boolean
}

export interface WorkspaceMessage extends Omit<ConversationMessageRecord, 'messageType'> {
  role: 'user' | 'assistant' | 'system'
}

export interface DocumentRecord {
  id: string
  name: string
  size: number
  status: string
  chunks: number
  pages: number | null
  uploadedAt: string
  contentType: string
  source: string
}