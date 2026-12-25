import { create } from 'zustand'
import { documentApi } from '../lib/api.js'
import { useAuthStore } from './authStore.ts'
import type { DocumentRecord } from '../types'

interface DocumentState {
  documents: DocumentRecord[]
  selectedDocumentId: string | null
  activeTab: string
  sidebarOpen: boolean
  loadMine: () => Promise<void>
  upsertDocument: (document: DocumentRecord) => void
  removeDocument: (id: string) => void
  setSelectedDocument: (id: string | null) => void
  setActiveTab: (tab: string) => void
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
  reset: () => void
}

export function normalizeDocument(document: any, fallback: Partial<DocumentRecord> = {}): DocumentRecord {
  return {
    id: String(document?.documentId || document?.id || fallback.id || crypto.randomUUID()),
    name: document?.fileName || document?.file_name || fallback.name || 'Untitled document',
    size: Number(document?.fileSize ?? document?.filesize ?? document?.file_size ?? fallback.size ?? 0),
    status: String(document?.documentStatus || document?.documentstatus || document?.status || fallback.status || 'INDEXED').toUpperCase(),
    chunks: Number(document?.chunksCreated ?? document?.totalChunks ?? document?.total_chunks ?? fallback.chunks ?? 0),
    pages: document?.totalPages ?? document?.total_pages ?? fallback.pages ?? null,
    uploadedAt: document?.createdAt || document?.created_at || document?.uploadedAt || fallback.uploadedAt || new Date().toISOString(),
    contentType: document?.fileType || document?.file_type || fallback.contentType || '',
    source: fallback.source || 'backend',
  }
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  selectedDocumentId: null,
  activeTab: '/',
  sidebarOpen: true,
  loadMine: async () => {
    const userId = useAuthStore.getState().user?.id
    if (userId === undefined || userId === null) {
      set({ documents: [], selectedDocumentId: null })
      return
    }
    try {
      const response = await documentApi.getMine()
      if (useAuthStore.getState().user?.id !== userId) return
      const records = Array.isArray(response) ? response : []
      const documents = records.map((record: any) => normalizeDocument(record))
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      set({ documents, selectedDocumentId: get().selectedDocumentId && documents.some((item) => item.id === get().selectedDocumentId) ? get().selectedDocumentId : null })
    } catch (error) {
      if (useAuthStore.getState().user?.id === userId) throw error
    }
  },
  upsertDocument: (document) => set((state) => ({ documents: [document, ...state.documents.filter((item) => item.id !== document.id)] })),
  removeDocument: (id) => set((state) => ({
    documents: state.documents.filter((document) => document.id !== id),
    selectedDocumentId: state.selectedDocumentId === id ? null : state.selectedDocumentId,
  })),
  setSelectedDocument: (id) => set({ selectedDocumentId: id }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  reset: () => set({ documents: [], selectedDocumentId: null }),
}))