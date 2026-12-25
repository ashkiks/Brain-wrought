import { useEffect, useRef, useState } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Copy,
  FileSearch,
  FileText,
  HardDrive,
  Home,
  Layers3,
  LoaderCircle,
  MessageSquareText,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Square,
  SlidersHorizontal,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { Toaster, toast as hotToast } from 'react-hot-toast'
import {
  ApiCapabilityError,
  deleteDocument,
  getDocumentDetails,
  askQuestion,
  listDocuments,
  searchChunks,
  streamQuestion,
  uploadDocument,
} from './lib/api.js'
import Login from './pages/Login.tsx'
import Register from './pages/Register.tsx'
import ProtectedRoute from './components/ProtectedRoute.tsx'
import ChatsPanel from './components/ChatsPanel.tsx'
import { useAuthStore } from './store/authStore.ts'
import { normalizeDocument, useDocumentStore } from './store/documentStore.ts'
import { useConversationStore } from './store/conversationStore.ts'

const DOCUMENTS_KEY = 'docmind.documents.v1'
const THEME_KEY = 'docmind.theme.v1'
const CONVERSATIONS_KEY = 'docmind.conversations.v1'
const ACTIVE_CONVERSATION_KEY = 'docmind.active-conversation.v1'


function readStoredDocuments() {
  try {
    const saved = JSON.parse(localStorage.getItem(DOCUMENTS_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function readStoredConversations() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONVERSATIONS_KEY) || '[]')
    return Array.isArray(saved) ? saved.filter((conversation) => Array.isArray(conversation.messages)) : []
  } catch {
    return []
  }
}

function readActiveConversation() {
  const activeId = localStorage.getItem(ACTIVE_CONVERSATION_KEY)
  return readStoredConversations().find((conversation) => conversation.localId === activeId) || null
}

function formatBytes(bytes) {
  if (!Number.isFinite(Number(bytes)) || Number(bytes) <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = Number(bytes)
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`
}

function formatShortDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  const days = Math.floor((Date.now() - date.getTime()) / 86400000)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function fileExtension(name = '') {
  return name.split('.').pop()?.toUpperCase() || 'DOC'
}

function BrandMark({ small = false }) {
  return (
      <span className={`brand-mark ${small ? 'brand-mark-small' : ''}`} aria-hidden="true">
      <FileText size={small ? 20 : 26} strokeWidth={2.5} />
      <i />
    </span>
  )
}

function StatusBadge({ status }) {
  const normalized = String(status || 'INDEXED').toUpperCase()
  return <span className={`status-badge status-${normalized.toLowerCase()}`}>{normalized}</span>
}

function Sidebar({ documents, uploads, onFiles, onRetryUpload, onOpenDocument, collapsed, onToggle, fileInputRef }) {
  const localFileInput = useRef(null)
  const fileInput = fileInputRef || localFileInput
  const [dragging, setDragging] = useState(false)
  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
    { to: '/history', label: 'Chat History', icon: MessageSquareText },
    { to: '/settings', label: 'Settings', icon: Settings },
  ]

  const acceptDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer.files?.length) onFiles(Array.from(event.dataTransfer.files))
  }

  return (
      <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="brand-row">
          <BrandMark />
          {!collapsed && <div className="brand-copy"><strong>Brain-wrought</strong><small>Read · Understand · Create</small></div>}
          <button className="icon-button collapse-button" onClick={onToggle} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <input ref={fileInput} className="visually-hidden" type="file" multiple accept=".pdf,.doc,.docx,.txt,.md,.rtf" onChange={(event) => {
          if (event.target.files?.length) onFiles(Array.from(event.target.files))
          event.target.value = ''
        }} />

        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title={collapsed ? label : undefined}>
                <Icon size={20} />
                {!collapsed && <span>{label}</span>}
              </NavLink>
          ))}
        </nav>

        <ChatsPanel collapsed={collapsed} />

        {!collapsed && (
            <>
              <div
                  className={`upload-card ${dragging ? 'is-dragging' : ''}`}
                  onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={acceptDrop}
              >
                <span className="upload-icon"><UploadCloud size={27} /></span>
                <strong>Upload document or drag here</strong>
                <span className="muted small-text">PDF, DOCX, TXT, and more</span>
                <button className="button button-primary browse-button" onClick={() => fileInput.current?.click()}>
                  <UploadCloud size={16} /> Browse Files
                </button>
              </div>

              {uploads.length > 0 && (
                  <div className="upload-jobs" aria-live="polite">
                    {uploads.map((job) => (
                        <div className="upload-job" key={job.id}>
                          <div className="upload-job-label"><span className="truncate">{job.name}</span><span>{job.progress}%</span></div>
                          <div className="progress-track"><span style={{ width: `${job.progress}%` }} /></div>
                          <div className="upload-job-footer"><span className="muted tiny-text">{job.label}</span>{job.failed && <button className="upload-retry" onClick={() => onRetryUpload(job)}>Retry</button>}</div>
                        </div>
                    ))}
                  </div>
              )}

              <div className="recent-heading"><strong>Recent Documents</strong><NavLink to="/knowledge">View all <ArrowRight size={13} /></NavLink></div>
              <div className="recent-list">
                {documents.length === 0 ? (
                    <div className="recent-empty">Your uploaded documents will appear here.</div>
                ) : documents.slice(0, 5).map((document) => (
                    <div className="recent-document" key={document.id}>
                      <button className="recent-document-main" onClick={() => onOpenDocument(document)} title={`View ${document.name}`}>
                        <span className={`file-badge badge-${fileExtension(document.name).toLowerCase()}`}>{fileExtension(document.name).slice(0, 4)}</span>
                        <span className="recent-document-copy"><strong className="truncate">{document.name}</strong><small>{formatBytes(document.size)} · {formatShortDate(document.uploadedAt)}</small><small className="recent-metadata">{document.chunks} chunks · {document.pages ?? '—'} pages · {document.status}</small></span>
                      </button>
                      <details className="document-menu">
                        <summary aria-label={`More options for ${document.name}`}><MoreHorizontal size={17} /></summary>
                        <div className="menu-popover">
                          <button onClick={() => onOpenDocument(document)}>View document</button>
                        </div>
                      </details>
                    </div>
                ))}
              </div>
            </>
        )}
        <button className="collapsed-upload" onClick={() => fileInput.current?.click()} title="Upload documents"><UploadCloud size={20} /></button>
      </aside>
  )
}

function TopBar({ onSearch, theme, onThemeToggle, apiStatus }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()
  const initials = user?.username?.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U'
  const statusLabels = {
    checking: 'Connecting to API…',
    connected: 'Backend connected',
    unavailable: 'Backend unavailable',
  }
  return (
      <header className="topbar">
        <div className={`system-pill system-${apiStatus}`}><span className={`status-dot ${apiStatus === 'unavailable' ? 'status-dot-offline' : ''}`} /> {statusLabels[apiStatus]}</div>
        <div className="topbar-actions">
          <button className="global-search" onClick={onSearch}>
            <Search size={17} /><span>Search documents...</span><kbd>⌘ K</kbd>
          </button>
          <button className="icon-button theme-toggle" onClick={onThemeToggle} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={18} />}
          </button>
          <div className="account-menu-wrap">
            <button className="account-menu-trigger" title="Account menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <span className="user-avatar">{initials}</span><span className="account-username">{user?.username || 'Account'}</span><ChevronDown size={15} className="avatar-chevron" />
            </button>
            {menuOpen && <div className="account-menu" role="menu">
              <strong>{user?.username}</strong><span className="role-badge">{user?.role || 'USER'}</span>
              <button role="menuitem" onClick={() => { logout(); setMenuOpen(false); navigate('/login', { replace: true }) }}>Log out</button>
            </div>}
          </div>
        </div>
      </header>
  )
}

function ContextBar({ documents, selectedContext, onSelect }) {
  return (
      <div className="context-bar">
        <span className="context-dot" />
        <label htmlFor="context-select">Context:</label>
        <select id="context-select" value={selectedContext} onChange={(event) => onSelect(event.target.value)}>
          <option value="all">All Documents ({documents.length})</option>
          {documents.map((document) => <option value={document.id} key={document.id}>{document.name}</option>)}
        </select>
        <span className="context-spacer" />
        <span className="pro-pill">Private workspace</span>
      </div>
  )
}

function ChatComposer({ onSend, disabled = false, compact = false, onStop }) {
  const [value, setValue] = useState('')
  const submit = () => {
    const query = value.trim()
    if (!query || disabled) return
    setValue('')
    onSend(query)
  }

  return (
      <div className={`composer-wrap ${compact ? 'composer-compact' : ''}`}>
        <div className="composer">
          <MessageSquareText className="composer-sparkle" size={18} />
          <textarea
              value={value}
              rows={1}
              placeholder="Ask a question about your documents..."
              aria-label="Ask a question about your documents"
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  submit()
                }
              }}
          />
          <button className={`send-button ${disabled && onStop ? 'stop-button' : ''}`} onClick={disabled && onStop ? onStop : submit} disabled={!disabled && !value.trim()} title={disabled && onStop ? 'Stop generating' : 'Send message'} aria-label={disabled && onStop ? 'Stop generating' : 'Send message'}>
            {disabled ? onStop ? <Square size={15} fill="currentColor" /> : <LoaderCircle size={18} className="spin" /> : <Send size={18} />}
          </button>
        </div>
        <div className="composer-footer">
          <span>Press <kbd>Enter</kbd> to send <i>·</i> <kbd>Shift + Enter</kbd> for new line</span>
          <span className="powered">Brain-wrought workspace</span>
        </div>
      </div>
  )
}

function HomePage({ documents, onSend, onSearch, onNewChat, onOpenDocument, onUpload }) {
  return (
      <main className="home-page dashboard-home workspace-home">
        <header className="dashboard-heading">
          <div><span className="eyebrow">DOCUMENT WORKSPACE</span><h1>Your library</h1><p>Browse documents, search across their contents, or ask a question in context.</p></div>
          <div className="dashboard-heading-actions"><button className="button button-secondary" onClick={onUpload}><UploadCloud size={16} /> Upload</button><button className="button button-primary" onClick={onSearch}><Search size={16} /> Search</button></div>
        </header>
        <section className="command-panel">
          <div className="command-panel-heading"><div><span className="command-kicker">ASK YOUR DOCUMENTS</span><p>Answers are grounded in the context selected above.</p></div><button className="text-action" onClick={onNewChat}><Plus size={15} /> New chat</button></div>
          <ChatComposer onSend={onSend} />
        </section>
        <div className="dashboard-columns">
          <section className="home-library">
            <div className="section-heading"><div><span className="eyebrow">LIBRARY</span><h2>Recently added</h2></div><NavLink to="/knowledge">View all <ArrowRight size={14} /></NavLink></div>
            {documents.length ? <div className="home-document-list">{documents.slice(0, 4).map((document) => (
              <button className="home-document" key={document.id} onClick={() => onOpenDocument(document)}><span className={`file-badge badge-${fileExtension(document.name).toLowerCase()}`}>{fileExtension(document.name).slice(0, 4)}</span><span className="home-document-copy"><strong>{document.name}</strong><small>{formatBytes(document.size)} · {document.chunks || 0} chunks · {formatShortDate(document.uploadedAt)}</small></span><ChevronRight size={16} /></button>
            ))}</div> : <div className="home-library-empty"><FileText size={22} /><p>Your library is empty. Add a document to start building a searchable knowledge base.</p></div>}
          </section>
        </div>
      </main>
  )
}

function CitationPills({ citations, documents, onOpenDocument }) {
  if (!citations?.length) return null
  return (
      <div className="citation-list">
        {citations.map((citation, index) => {
          const name = citation.fileName || citation.file_name || 'Source document'
          const page = citation.pageNumber ?? citation.page_number
          const source = documents.find((document) => document.id === citation.documentId) || null
          const chunk = citation.chunkIndex ?? citation.chunk_index
          const title = [name, page ? `Page ${page}` : null, chunk != null ? `Chunk ${chunk}` : null].filter(Boolean).join(' · ')
          return (
              <button key={`${citation.documentId || name}-${index}`} className="citation-pill" title={title} aria-label={`Open source: ${title}`} onClick={() => source && onOpenDocument(source)}>
                <FileText size={12} /> {name}{page ? ` (p. ${page})` : ''}
              </button>
          )
        })}
      </div>
  )
}

function ChatMessage({ message, isLastAssistant, onCopy, onRegenerate, onOpenDocument, documents }) {
  const [vote, setVote] = useState('')
  if (message.role === 'user') {
    return <div className="message-row user-row"><div className="user-message">{message.content}</div><span className="message-avatar">AS</span></div>
  }

  return (
      <div className="message-row assistant-row">
        <span className="assistant-mark"><Bot size={20} /></span>
        <article className={`assistant-message ${message.error ? 'assistant-error' : ''}`}>
          {message.error && <div className="message-error-label"><AlertCircle size={14} /> {message.errorMessage || 'Backend capability notice'}</div>}
          {message.streaming && !message.content ? <div className="streaming-placeholder"><span className="thinking-dots"><i /><i /><i /></span><span>Searching your documents…</span></div> : <div className="markdown-body"><ReactMarkdown>{message.content}</ReactMarkdown>{message.streaming && <span className="stream-cursor" aria-label="Response is streaming" />}</div>}
          <CitationPills citations={message.citations} documents={documents} onOpenDocument={onOpenDocument} />
          {!message.error && !message.streaming && (
              <div className="message-actions">
                <button title="Copy response" onClick={() => onCopy(message.content)}><Copy size={16} /></button>
                <button title="Helpful" className={vote === 'up' ? 'voted' : ''} onClick={() => setVote(vote === 'up' ? '' : 'up')}><ThumbsUp size={16} /></button>
                <button title="Not helpful" className={vote === 'down' ? 'voted' : ''} onClick={() => setVote(vote === 'down' ? '' : 'down')}><ThumbsDown size={16} /></button>
                {isLastAssistant && <button title="Regenerate response" onClick={onRegenerate}><RefreshCw size={16} /></button>}
              </div>
          )}
        </article>
      </div>
  )
}

function ChatPage({ messages, loading, onSend, onStop, onRegenerate, onOpenDocument, documents, onSearch }) {
  const bottomRef = useRef(null)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])
  const lastAssistant = messages.findLastIndex((message) => message.role === 'assistant')

  return (
      <main className="chat-page">
        <div className="chat-tools"><span><MessageSquareText size={15} /> Document chat</span><button onClick={onSearch}><Search size={15} /> Search knowledge</button></div>
        <div className="messages-scroll">
          {messages.length === 0 ? (
              <div className="chat-welcome"><span className="welcome-icon"><BookOpen size={25} /></span><span className="eyebrow">DOCUMENT Q&amp;A</span><h2>Start with a question.</h2><p>Brain-wrought searches your selected context and returns an answer with source citations when available.</p><button className="button button-quiet" onClick={() => onSend('Summarize my documents and highlight the most important points.')}>Try a sample question <ArrowRight size={15} /></button></div>
          ) : messages.map((message, index) => (
              <ChatMessage key={message.id} message={message} isLastAssistant={index === lastAssistant} onCopy={(text) => navigator.clipboard?.writeText(text)} onRegenerate={onRegenerate} onOpenDocument={onOpenDocument} documents={documents} />
          ))}
          <div ref={bottomRef} />
        </div>
        <ChatComposer onSend={onSend} disabled={loading} onStop={onStop} compact />
      </main>
  )
}

function DocumentTable({ documents, onOpenDocument, onDelete }) {
  if (!documents.length) {
    return <div className="empty-panel"><span className="empty-icon"><BookOpen size={26} /></span><h3>Your knowledge base is ready</h3><p>Upload your first document and it will appear here with its indexing details.</p></div>
  }

  return (
      <div className="document-table-wrap">
        <table className="document-table">
          <thead><tr><th>Document</th><th>Status</th><th>Size</th><th>Chunks</th><th>Uploaded</th><th /></tr></thead>
          <tbody>{documents.map((document) => (
              <tr key={document.id}>
                <td><button className="table-document" onClick={() => onOpenDocument(document)}><span className={`file-badge badge-${fileExtension(document.name).toLowerCase()}`}>{fileExtension(document.name).slice(0, 4)}</span><strong>{document.name}</strong></button></td>
                <td><StatusBadge status={document.status} /></td>
                <td>{formatBytes(document.size)}</td>
                <td>{document.chunks || '—'}</td>
                <td>{formatShortDate(document.uploadedAt)}</td>
                <td><button className="icon-button table-more" onClick={() => onDelete(document)} title="Delete document"><Trash2 size={16} /></button></td>
              </tr>
          ))}</tbody>
        </table>
      </div>
  )
}

function KnowledgePage({ documents, onOpenDocument, onDelete, onSearch }) {
  return (
      <main className="page-content">
        <div className="page-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h1>Knowledge Base</h1><p>Browse your uploaded documents and their indexing status.</p></div><button className="button button-secondary" onClick={onSearch}><Search size={16} /> Semantic search</button></div>
        <div className="summary-strip"><div><BookOpen size={18} /><span><strong>{documents.length}</strong><small>Documents</small></span></div><div><Layers3 size={18} /><span><strong>{documents.reduce((total, document) => total + (document.chunks || 0), 0)}</strong><small>Indexed chunks</small></span></div><div><CheckCircle2 size={18} /><span><strong>{documents.filter((document) => document.status === 'INDEXED').length}</strong><small>Indexed</small></span></div></div>
        <DocumentTable documents={documents} onOpenDocument={onOpenDocument} onDelete={onDelete} />
      </main>
  )
}

function HistoryPage({ conversations, onOpenChat, onNewChat }) {
  return (
      <main className="page-content">
        <div className="page-heading"><div><span className="eyebrow">YOUR WORKSPACE</span><h1>Chat History</h1><p>Pick up where you left off with your document conversations.</p></div></div>
        {conversations.length > 0 ? (
            <div className="history-list">{conversations.map((conversation) => <button className="history-card" key={conversation.id} onClick={() => onOpenChat(conversation.id)}><span className="history-icon"><MessageSquareText size={19} /></span><span><strong>{conversation.title || 'Document conversation'}</strong><small>Updated {formatShortDate(conversation.updatedAt)}</small></span><ChevronRight size={18} /></button>)}</div>
        ) : <div className="empty-panel"><span className="empty-icon"><Clock3 size={25} /></span><h3>No conversations yet</h3><p>Your conversations will be saved here as you chat with your documents.</p><button className="button button-secondary" onClick={onNewChat}>Start a conversation <ArrowRight size={15} /></button></div>}
      </main>
  )
}

function SettingsPage({ theme, onThemeToggle, streamingEnabled, onStreamingToggle }) {
  return (
      <main className="page-content">
        <div className="page-heading"><div><span className="eyebrow">PREFERENCES</span><h1>Settings</h1><p>Manage your Brain-wrought workspace preferences.</p></div></div>
        <section className="settings-card"><div className="settings-icon"><Sun size={19} /></div><div className="settings-copy"><strong>Appearance</strong><small>Choose the look that works best for you.</small></div><button className="button button-secondary" onClick={onThemeToggle}>{theme === 'dark' ? 'Switch to light' : 'Switch to dark'}</button></section>
        <section className="settings-card"><div className="settings-icon"><MessageSquareText size={19} /></div><div className="settings-copy"><strong>Chat responses</strong><small>Choose streamed tokens or a standard response.</small></div><button className="button button-secondary" role="switch" aria-checked={streamingEnabled} onClick={onStreamingToggle}>{streamingEnabled ? 'Streaming' : 'Standard'}</button></section>
        <section className="settings-card"><div className="settings-icon"><HardDrive size={19} /></div><div className="settings-copy"><strong>API base URL</strong><small>Configured for the local Vite proxy to http://localhost:8081.</small></div><span className="settings-value">{import.meta.env.VITE_API_BASE_URL || '/api/v1'}</span></section>
        <div className="settings-note"><AlertCircle size={17} /><p>Chat streaming returns text tokens only, and the backend does not expose a document chunk-preview route. See <code>Frontend/README.md</code> for the API contract and fallbacks.</p></div>
      </main>
  )
}

function SemanticSearchModal({ documents, initialDocumentId, onClose, onOpenDocument }) {
  const [query, setQuery] = useState('')
  const [documentId, setDocumentId] = useState(initialDocumentId || 'all')
  const [topK, setTopK] = useState('8')
  const [matches, setMatches] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [searchNonce, setSearchNonce] = useState(0)

  useEffect(() => {
    if (!query.trim()) {
      setMatches([])
      setError('')
      setLoading(false)
      return undefined
    }
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      setMatches([])
      try {
        const result = await searchChunks({ query: query.trim(), documentId: documentId === 'all' ? null : documentId, topK: Number(topK), signal: controller.signal })
        setMatches(result?.matches || result?.results || [])
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof ApiCapabilityError ? reason.message || 'Semantic search is not available in the backend yet.' : reason.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 300)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [query, documentId, topK, searchNonce])

  const runSearch = (event) => {
    event.preventDefault()
    if (query.trim()) setSearchNonce((nonce) => nonce + 1)
  }

  return (
      <div className="modal-backdrop search-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <section className="search-modal" role="dialog" aria-modal="true" aria-labelledby="search-title">
          <div className="search-modal-glow" />
          <button className="modal-close" onClick={onClose} aria-label="Close search"><X size={21} /></button>
          <div className="search-modal-heading"><BrandMark small /><div><h2 id="search-title">Semantic <span>Vector Similarity</span> Search</h2><p>Find relevant concepts, clauses, or facts across your documents</p></div></div>
          <form className="semantic-search-form" onSubmit={runSearch}>
            <Search size={20} />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search concepts, clauses, or facts across vector chunks..." />
            <button className="button button-gradient" type="submit" disabled={loading || !query.trim()}>{loading ? <LoaderCircle size={17} className="spin" /> : <Search size={17} />} Search</button>
          </form>
          <div className="search-filter-row"><span className="filter-label"><SlidersHorizontal size={16} /> Filters</span><label>Document <select value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="all">All documents</option>{documents.map((document) => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label><label>Matches <select value={topK} onChange={(event) => setTopK(event.target.value)}><option value="5">Top 5</option><option value="8">Top 8</option><option value="12">Top 12</option></select></label></div>
          <div className="search-results">
            {error ? <div className="inline-error"><AlertCircle size={18} /><span>{error}</span></div> : loading ? (
                <div className="search-loading"><LoaderCircle size={21} className="spin" /><span>Looking across indexed document chunks…</span></div>
            ) : matches.length ? (
                matches.map((match, index) => {
                  const rawScore = Number(match.similarityScore)
                  const percentage = Number.isFinite(rawScore) ? Math.round(Math.max(0, Math.min(1, rawScore > 1 ? rawScore / 100 : rawScore)) * 100) : null
                  const document = documents.find((item) => item.id === match.documentId) || null
                  return <button className="search-result" key={`${match.documentId || match.fileName}-${match.chunkIndex ?? index}-${index}`} onClick={() => document && onOpenDocument(document)} disabled={!document} aria-label={`Open ${match.fileName || 'document'} search result`}>
                    <span className="result-rank">{String(index + 1).padStart(2, '0')}</span>
                    <span className="result-main"><strong>{match.fileName || document.name || 'Document chunk'}</strong><span className="result-meta">{match.pageNumber != null && <span>Page {match.pageNumber}</span>}{match.chunkIndex != null && <span>Chunk #{match.chunkIndex}</span>}</span><small>{match.snippet || match.content || 'No preview available.'}</small><span className="similarity-meter"><span className="similarity-track"><i style={{ width: `${percentage ?? 0}%` }} /></span><span>{percentage == null ? 'Relevance unavailable' : `${percentage}% relevant`}</span></span></span>
                    <ChevronRight className="result-open-icon" size={17} />
                  </button>
                })
            ) : (
                <div className="search-empty"><span className="search-illustration"><FileSearch size={38} /><Search size={22} /></span><h3>{query.trim() ? 'No close matches found' : <>Explore your <span>document knowledge</span></>}</h3><p>{query.trim() ? 'Try a broader phrase or adjust your filters.' : 'Search concepts, clauses, and facts across indexed documents.'}</p></div>
            )}
          </div>
        </section>
      </div>
  )
}

function DocumentDetailModal({ document, onClose, onChat, onRemoved }) {
  const [details, setDetails] = useState(document)
  const [chunkPreviews, setChunkPreviews] = useState([])
  const [chunksLoading, setChunksLoading] = useState(true)
  const [chunksError, setChunksError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [actionError, setActionError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setDetails(document)
    setChunkPreviews([])
    setChunksLoading(true)
    setChunksError('')
    setDetailError('')

    const loadDetailsAndChunks = async () => {
      let currentDetails = document
      try {
        const result = await getDocumentDetails(document.id)
        if (!active) return
        currentDetails = normalizeDocument(result, document)
        setDetails(currentDetails)
      } catch (reason) {
        if (active) setDetailError(reason.message)
      }

      try {
        const result = await searchChunks({
          query: currentDetails.name || 'content',
          documentId: document.id,
          topK: currentDetails.chunks || 20,
          signal: controller.signal,
        })
        if (!active) return
        const matches = result?.matches ?? result?.results ?? result?.data?.matches ?? result?.data?.results
        const chunks = Array.isArray(matches) ? [...matches] : []
        chunks.sort((first, second) => {
          const firstIndex = first?.chunkIndex
          const secondIndex = second?.chunkIndex
          const firstHasIndex = firstIndex !== null && firstIndex !== undefined && Number.isFinite(Number(firstIndex))
          const secondHasIndex = secondIndex !== null && secondIndex !== undefined && Number.isFinite(Number(secondIndex))
          if (firstHasIndex && secondHasIndex) return Number(firstIndex) - Number(secondIndex)
          if (firstHasIndex) return -1
          if (secondHasIndex) return 1
          return 0
        })
        setChunkPreviews(chunks)
      } catch (reason) {
        if (active && reason?.name !== 'AbortError') setChunksError(reason.message)
      } finally {
        if (active) setChunksLoading(false)
      }
    }

    loadDetailsAndChunks()
    return () => {
      active = false
      controller.abort()
    }
  }, [document.id])

  const removeDocument = async () => {
    setDeleting(true)
    setActionError('')
    try {
      await deleteDocument(document.id)
      onRemoved(document.id)
      onClose()
    } catch (reason) {
      setActionError(reason.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
      <div className="modal-backdrop detail-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <section className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="document-title">
          <header className="detail-header"><span className="detail-file-icon"><FileText size={25} /></span><div className="detail-title-copy"><h2 id="document-title">{details.name}</h2><div className="document-id-line"><span>{details.id}</span><button title="Copy document ID" onClick={() => navigator.clipboard?.writeText(details.id)}><Copy size={13} /></button><span className="detail-dot" /><StatusBadge status={details.status} /></div></div><button className="detail-close" onClick={onClose} aria-label="Close document details"><X size={21} /></button></header>
          <div className="detail-stats">
            <div><HardDrive size={17} /><span>File Size</span><strong>{formatBytes(details.size)}</strong></div>
            <div><Layers3 size={18} /><span>Vector Chunks</span><strong>{details.chunks || 0} Chunks</strong></div>
            <div><FileText size={17} /><span>Total Pages</span><strong>{details.pages ?? '—'} {details.pages === 1 ? 'Page' : 'Pages'}</strong></div>
            <div><CalendarDays size={17} /><span>Uploaded</span><strong>{new Date(details.uploadedAt).toLocaleDateString()}</strong></div>
          </div>
          <div className="chunks-section"><div className="chunks-heading"><h3>INDEXED VECTOR CHUNKS</h3><span>{details.chunks ? `${details.chunks} chunks` : 'PREVIEW'}</span></div>
            {detailError && <div className="detail-action-error"><AlertCircle size={15} /> {detailError}</div>}
            {chunksLoading ? <div className="chunks-unavailable"><LoaderCircle size={21} className="spin" /><p>Loading indexed chunks…</p></div> : chunksError ? <div className="detail-action-error"><AlertCircle size={15} /> {chunksError}</div> : chunkPreviews.length ? chunkPreviews.map((chunk, index) => {
              const score = Number(chunk?.similarityScore)
              const similarity = Number.isFinite(score) ? Math.round(Math.max(0, Math.min(1, score > 1 ? score / 100 : score)) * 100) : null
              return <article className="chunk-card" key={chunk?.id || `chunk-${chunk?.chunkIndex ?? index}`}>
                <div className="chunk-card-header">
                  <strong>Chunk #{chunk?.chunkIndex ?? index}</strong>
                  <div className="chunk-card-meta">
                    {chunk?.pageNumber != null && <small>Page {chunk.pageNumber}</small>}
                    {similarity != null && <small>{similarity}% similarity</small>}
                  </div>
                </div>
                <p>{typeof chunk === 'string' ? chunk : chunk?.snippet || chunk?.content || chunk?.text || 'No content preview was returned.'}</p>
              </article>
            }) : <div className="chunks-unavailable"><Layers3 size={24} /><p>No indexed chunks were returned for this document.</p></div>}
            {actionError && <div className="detail-action-error"><AlertCircle size={15} /> {actionError}</div>}
          </div>
          <footer className="detail-footer"><button className="delete-document" onClick={removeDocument} disabled={deleting}><Trash2 size={17} /> {deleting ? 'Deleting…' : 'Delete Document'}</button><span /><button className="button button-outline" onClick={onClose}>Close</button><button className="button button-blue" onClick={() => onChat(details)}><MessageSquareText size={17} /> Chat with Document</button></footer>
        </section>
      </div>
  )
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    const timeout = window.setTimeout(onClose, 5000)
    return () => window.clearTimeout(timeout)
  }, [toast, onClose])
  if (!toast) return null
  return <div className={`toast ${toast.type || 'info'}`} role="status"><span>{toast.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}</span><p>{toast.message}</p><button onClick={onClose} aria-label="Dismiss"><X size={16} /></button></div>
}

function LegacyWorkspaceApp() {
  const navigate = useNavigate()
  const [initialConversation] = useState(readActiveConversation)
  const streamController = useRef(null)
  const [documents, setDocuments] = useState(readStoredDocuments)
  const [conversations, setConversations] = useState(readStoredConversations)
  const [activeConversationKey, setActiveConversationKey] = useState(() => initialConversation?.localId || crypto.randomUUID())
  const [uploads, setUploads] = useState([])
  const [collapsed, setCollapsed] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark')
  const [selectedContext, setSelectedContext] = useState(() => initialConversation?.context || 'all')
  const [searchOpen, setSearchOpen] = useState(false)
  const [detailDocument, setDetailDocument] = useState(null)
  const [messages, setMessages] = useState(() => initialConversation?.messages || [])
  const [loading, setLoading] = useState(false)
  const [conversationId, setConversationId] = useState(() => initialConversation?.conversationId || null)
  const [toast, setToast] = useState(null)
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    try { localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(documents)) } catch { /* Local metadata is a convenience, not a requirement. */ }
  }, [documents])

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem(ACTIVE_CONVERSATION_KEY, activeConversationKey)
  }, [activeConversationKey])

  useEffect(() => {
    if (!messages.length) return undefined
    const timer = window.setTimeout(() => {
      const lastQuestion = messages.findLast((message) => message.role === 'user')
      const record = {
        localId: activeConversationKey,
        conversationId,
        context: selectedContext,
        title: lastQuestion?.content?.slice(0, 76) || 'Document conversation',
        messages: messages.map(({ streaming, ...message }) => ({ ...message, streaming: false })),
        updatedAt: new Date().toISOString(),
      }
      setConversations((current) => {
        const next = [record, ...current.filter((item) => item.localId !== activeConversationKey)].slice(0, 30)
        try { localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(next)) } catch { /* Conversation history is a convenience, not a requirement. */ }
        return next
      })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [messages, conversationId, activeConversationKey, selectedContext])

  useEffect(() => {
    let active = true
    listDocuments().then((result) => {
      if (!active) return
      setApiStatus('connected')
      const records = Array.isArray(result) ? result : result?.documents || result?.content || []
      if (records.length) {
        setDocuments((current) => {
          const merged = new Map(current.map((document) => [document.id, document]))
          records.forEach((record) => {
            const normalized = normalizeDocument(record, { source: 'backend' })
            merged.set(normalized.id, normalized)
          })
          return Array.from(merged.values()).sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
        })
      }
    }).catch(() => { if (active) setApiStatus('unavailable') })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setDetailDocument(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateUpload = (id, patch) => setUploads((current) => current.map((job) => job.id === id ? { ...job, ...patch } : job))
  const uploadFile = async (file, id = crypto.randomUUID()) => {
    setUploads((current) => current.some((job) => job.id === id)
      ? current.map((job) => job.id === id ? { ...job, file, progress: 0, label: 'Waiting to upload', failed: false } : job)
      : [...current, { id, name: file.name, file, progress: 0, label: 'Waiting to upload' }])
    try {
      updateUpload(id, { label: 'Uploading', failed: false })
      const response = await uploadDocument(file, (progress, label) => updateUpload(id, { progress, label }))
      setApiStatus('connected')
      const record = normalizeDocument(response, { id, name: file.name, size: file.size, uploadedAt: new Date().toISOString(), contentType: file.type })
      setDocuments((current) => [record, ...current.filter((document) => document.id !== record.id)])
      updateUpload(id, { progress: 100, label: 'Indexed', failed: false })
      setToast({ type: 'success', message: `${record.name} uploaded successfully.` })
      window.setTimeout(() => setUploads((current) => current.filter((job) => job.id !== id)), 4500)
    } catch (reason) {
      updateUpload(id, { label: 'Upload failed', failed: true, error: reason.message })
      setToast({ type: 'error', message: reason.message || 'Upload failed. Please try again.' })
    }
  }

  const handleFiles = async (files) => {
    for (const file of files) await uploadFile(file)
  }

  const retryUpload = (job) => job.file && uploadFile(job.file, job.id)

  const persistCurrentConversation = () => {
    if (!messages.length) return
    const lastQuestion = messages.findLast((message) => message.role === 'user')
    const record = {
      localId: activeConversationKey,
      conversationId,
      context: selectedContext,
      title: lastQuestion?.content?.slice(0, 76) || 'Document conversation',
      messages: messages.map(({ streaming, ...message }) => ({ ...message, streaming: false })),
      updatedAt: new Date().toISOString(),
    }
    const next = [record, ...conversations.filter((item) => item.localId !== activeConversationKey)].slice(0, 30)
    setConversations(next)
    try { localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(next)) } catch { /* Conversation history is a convenience, not a requirement. */ }
  }

  const runAssistant = async ({ query, documentId, assistantId }) => {
    const controller = new AbortController()
    streamController.current = controller
    setLoading(true)
    try {
      const response = await streamQuestion({
        query,
        documentId,
        conversationId,
        signal: controller.signal,
        onFallback: () => setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: '', citations: [], streaming: true }
          : message)),
        onToken: (token) => setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: message.content + token }
          : message)),
      })
      setApiStatus('connected')
      setConversationId(response.conversationId || conversationId)
      setMessages((current) => current.map((message) => message.id === assistantId
        ? { ...message, content: response.answer, citations: response.citations || [], streaming: false }
        : message))
    } catch (reason) {
      if (reason?.name === 'AbortError' || controller.signal.aborted) {
        setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: message.content || 'Response stopped.', streaming: false, stopped: true }
          : message))
      } else {
        if (reason.message?.includes('Can’t reach the Brain-wrought API')) setApiStatus('unavailable')
        setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: message.content || reason.message || 'The request could not be completed.', streaming: false, error: true, errorMessage: reason.message }
          : message))
      }
    } finally {
      if (streamController.current === controller) streamController.current = null
      setLoading(false)
    }
  }

  const sendQuestion = async (query, options = {}) => {
    const text = query.trim()
    if (!text || loading) return
    const documentId = options.documentId ?? (selectedContext === 'all' ? null : selectedContext)
    const userMessage = { id: crypto.randomUUID(), role: 'user', content: text, documentId }
    const assistantId = crypto.randomUUID()
    setMessages((current) => [...current, userMessage, { id: assistantId, role: 'assistant', content: '', streaming: true, citations: [] }])
    navigate('/chat')
    runAssistant({ query: text, documentId, assistantId })
  }

  const regenerate = async () => {
    const lastQuestion = messages.findLast((message) => message.role === 'user')
    if (!lastQuestion || loading) return
    const documentId = lastQuestion.documentId ?? (selectedContext === 'all' ? null : selectedContext)
    const assistantId = crypto.randomUUID()
    setMessages((current) => [...current.filter((message) => message.id !== current.findLast((item) => item.role === 'assistant')?.id), { id: assistantId, role: 'assistant', content: '', streaming: true, citations: [] }])
    runAssistant({ query: lastQuestion.content, documentId, assistantId })
  }

  const stopResponse = () => streamController.current?.abort()

  const startNewConversation = () => {
    persistCurrentConversation()
    streamController.current?.abort()
    setActiveConversationKey(crypto.randomUUID())
    setConversationId(null)
    setMessages([])
    navigate('/chat')
  }

  const openConversation = (conversation) => {
    persistCurrentConversation()
    streamController.current?.abort()
    setActiveConversationKey(conversation.localId)
    setConversationId(conversation.conversationId || null)
    setSelectedContext(conversation.context || 'all')
    setMessages(conversation.messages.map((message) => ({ ...message, streaming: false })))
    navigate('/chat')
  }

  const openChatForDocument = (document) => {
    setSelectedContext(document.id)
    setDetailDocument(null)
    sendQuestion(`Help me understand ${document.name}.`, { documentId: document.id })
  }

  const deleteFromLocal = (id) => {
    setDocuments((current) => current.filter((document) => document.id !== id))
    if (selectedContext === id) setSelectedContext('all')
    setToast({ type: 'success', message: 'Document removed from this workspace.' })
  }

  const showDeleteNotice = async (document) => {
    try {
      await deleteDocument(document.id)
      deleteFromLocal(document.id)
    } catch (reason) {
      setToast({ type: 'error', message: reason.message })
    }
  }

  const closeToast = () => setToast(null)
  const selectedDocument = documents.find((document) => document.id === selectedContext)
  const historyConversations = messages.length ? [
    { localId: activeConversationKey, title: messages.findLast((message) => message.role === 'user')?.content?.slice(0, 76) || 'Document conversation', messages, updatedAt: new Date().toISOString() },
    ...conversations.filter((conversation) => conversation.localId !== activeConversationKey),
  ] : conversations

  return (
      <div className={`app-shell ${theme === 'light' ? 'theme-light' : ''}`}>
        <Sidebar documents={documents} uploads={uploads} onFiles={handleFiles} onRetryUpload={retryUpload} onOpenDocument={setDetailDocument} collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
        <div className="workspace">
          <TopBar onSearch={() => setSearchOpen(true)} theme={theme} onThemeToggle={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} apiStatus={apiStatus} />
          <ContextBar documents={documents} selectedContext={selectedContext} onSelect={setSelectedContext} />
          <Routes>
            <Route path="/" element={<HomePage documents={documents} onSend={sendQuestion} onNewChat={startNewConversation} onOpenDocument={setDetailDocument} onSearch={() => setSearchOpen(true)} />} />
            <Route path="/chat" element={<ChatPage messages={messages} loading={loading} onSend={sendQuestion} onStop={stopResponse} onRegenerate={regenerate} onOpenDocument={setDetailDocument} documents={documents} onSearch={() => setSearchOpen(true)} />} />
            <Route path="/knowledge" element={<KnowledgePage documents={documents} onOpenDocument={setDetailDocument} onDelete={showDeleteNotice} onSearch={() => setSearchOpen(true)} />} />
            <Route path="/history" element={<HistoryPage conversations={historyConversations} onOpenChat={openConversation} />} />
            <Route path="/settings" element={<SettingsPage theme={theme} onThemeToggle={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} />} />
            <Route path="*" element={<HomePage documents={documents} onSend={sendQuestion} onNewChat={startNewConversation} onOpenDocument={setDetailDocument} onSearch={() => setSearchOpen(true)} />} />
          </Routes>
        </div>
        <Toast toast={toast} onClose={closeToast} />
        {searchOpen && <SemanticSearchModal documents={documents} initialDocumentId={selectedDocument?.id} onClose={() => setSearchOpen(false)} onOpenDocument={(document) => { setSearchOpen(false); setDetailDocument(document) }} />}
        {detailDocument && <DocumentDetailModal document={detailDocument} onClose={() => setDetailDocument(null)} onChat={openChatForDocument} onRemoved={deleteFromLocal} />}
      </div>
  )
}

function WorkspaceApp() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const documents = useDocumentStore((state) => state.documents)
  const selectedDocumentId = useDocumentStore((state) => state.selectedDocumentId)
  const sidebarOpen = useDocumentStore((state) => state.sidebarOpen)
  const setSelectedDocument = useDocumentStore((state) => state.setSelectedDocument)
  const setActiveTab = useDocumentStore((state) => state.setActiveTab)
  const loadMine = useDocumentStore((state) => state.loadMine)
  const upsertDocument = useDocumentStore((state) => state.upsertDocument)
  const removeDocument = useDocumentStore((state) => state.removeDocument)
  const toggleSidebar = useDocumentStore((state) => state.toggleSidebar)
  const chats = useConversationStore((state) => state.chats)
  const messages = useConversationStore((state) => state.messages)
  const conversationId = useConversationStore((state) => state.conversationId)
  const activeChatId = useConversationStore((state) => state.activeChatId)
  const streamingEnabled = useConversationStore((state) => state.streamingEnabled)
  const loadChats = useConversationStore((state) => state.loadChats)
  const appendMessage = useConversationStore((state) => state.appendMessage)
  const updateMessage = useConversationStore((state) => state.updateMessage)
  const removeMessage = useConversationStore((state) => state.removeMessage)
  const newChat = useConversationStore((state) => state.newChat)
  const selectChat = useConversationStore((state) => state.selectChat)
  const setConversationId = useConversationStore((state) => state.setConversationId)
  const setStreamingEnabled = useConversationStore((state) => state.setStreamingEnabled)
  const [uploads, setUploads] = useState([])
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light')
  const [searchOpen, setSearchOpen] = useState(false)
  const [detailDocument, setDetailDocument] = useState(null)
  const [loading, setLoading] = useState(false)
  const [apiStatus, setApiStatus] = useState('checking')
  const streamController = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    setActiveTab(location.pathname)
  }, [location.pathname, setActiveTab])

  useEffect(() => {
    if (!user?.id) return undefined
    setApiStatus('checking')
    void loadMine().then(() => setApiStatus('connected')).catch(() => setApiStatus('unavailable'))
    void loadChats()
    return undefined
  }, [user?.id, loadMine, loadChats])

  useEffect(() => {
    const resetWorkspace = () => {
      useDocumentStore.getState().reset()
      useConversationStore.getState().reset()
    }
    window.addEventListener('brainwrought:logout', resetWorkspace)
    return () => window.removeEventListener('brainwrought:logout', resetWorkspace)
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setDetailDocument(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const updateUpload = (id, patch) => setUploads((current) => current.map((job) => job.id === id ? { ...job, ...patch } : job))
  const uploadFile = async (file, id = crypto.randomUUID()) => {
    setUploads((current) => current.some((job) => job.id === id)
      ? current.map((job) => job.id === id ? { ...job, file, progress: 0, label: 'Waiting to upload', failed: false } : job)
      : [...current, { id, name: file.name, file, progress: 0, label: 'Waiting to upload' }])
    try {
      updateUpload(id, { label: 'Uploading', failed: false })
      const response = await uploadDocument(file, (progress, label) => updateUpload(id, { progress, label }))
      const record = normalizeDocument(response, { id, name: file.name, size: file.size, uploadedAt: new Date().toISOString(), contentType: file.type })
      upsertDocument(record)
      setApiStatus('connected')
      updateUpload(id, { progress: 100, label: 'Indexed', failed: false })
      hotToast.success(`${record.name} uploaded successfully.`)
      window.setTimeout(() => setUploads((current) => current.filter((job) => job.id !== id)), 4500)
    } catch (reason) {
      updateUpload(id, { label: 'Upload failed', failed: true, error: reason.message })
      hotToast.error(reason.message || 'Upload failed. Please try again.')
    }
  }

  const handleFiles = async (files) => {
    for (const file of files) await uploadFile(file)
  }
  const retryUpload = (job) => job.file && uploadFile(job.file, job.id)

  const runAssistant = async ({ query, documentId, assistantId, requestConversationId }) => {
    const controller = new AbortController()
    streamController.current = controller
    setLoading(true)
    try {
      const response = streamingEnabled
        ? await streamQuestion({
          query,
          documentId,
          conversationId: requestConversationId,
          signal: controller.signal,
          onFallback: () => updateMessage(assistantId, { content: '', citations: [], streaming: true }),
          onToken: (token) => {
            const previous = useConversationStore.getState().messages.find((message) => message.id === assistantId)?.content || ''
            updateMessage(assistantId, { content: previous + token })
          },
        })
        : await askQuestion({ query, documentId, conversationId: requestConversationId, signal: controller.signal })
      setApiStatus('connected')
      setConversationId(response.conversationId || requestConversationId)
      updateMessage(assistantId, { content: response.answer, citations: response.citations || [], streaming: false })
    } catch (reason) {
      if (reason?.name === 'AbortError' || controller.signal.aborted) {
        const previous = useConversationStore.getState().messages.find((message) => message.id === assistantId)?.content
        updateMessage(assistantId, { content: previous || 'Response stopped.', streaming: false, stopped: true })
      } else {
        if (reason.message?.includes('Can’t reach the Brain-wrought API')) setApiStatus('unavailable')
        updateMessage(assistantId, { content: reason.message || 'The request could not be completed.', streaming: false, error: true, errorMessage: reason.message })
      }
    } finally {
      if (streamController.current === controller) streamController.current = null
      setLoading(false)
    }
  }

  const sendQuestion = (question, options = {}) => {
    const text = question.trim()
    if (!text || loading) return
    let activeId = useConversationStore.getState().activeChatId
    if (!activeId) activeId = useConversationStore.getState().newChat()
    const requestConversationId = useConversationStore.getState().conversationId || activeId
    const documentId = options.documentId ?? selectedDocumentId ?? undefined
    const now = new Date().toISOString()
    const assistantId = crypto.randomUUID()
    appendMessage({ id: crypto.randomUUID(), role: 'user', content: text, createdAt: now, documentId })
    appendMessage({ id: assistantId, role: 'assistant', content: '', createdAt: new Date().toISOString(), streaming: true, citations: [] })
    navigate('/chat')
    void runAssistant({ query: text, documentId, assistantId, requestConversationId })
  }

  const regenerate = () => {
    const currentMessages = useConversationStore.getState().messages
    const lastQuestion = currentMessages.findLast((message) => message.role === 'user')
    const lastAnswer = currentMessages.findLast((message) => message.role === 'assistant')
    if (!lastQuestion || loading) return
    if (lastAnswer) removeMessage(lastAnswer.id)
    const assistantId = crypto.randomUUID()
    appendMessage({ id: assistantId, role: 'assistant', content: '', createdAt: new Date().toISOString(), streaming: true, citations: [] })
    void runAssistant({
      query: lastQuestion.content,
      documentId: lastQuestion.documentId ?? selectedDocumentId ?? undefined,
      assistantId,
      requestConversationId: useConversationStore.getState().conversationId || activeChatId,
    })
  }

  const stopResponse = () => streamController.current?.abort()
  const startNewConversation = () => {
    streamController.current?.abort()
    newChat()
    navigate('/chat')
  }
  const openConversation = async (id) => {
    streamController.current?.abort()
    await selectChat(id)
    navigate('/chat')
  }
  const openChatForDocument = (document) => {
    setSelectedDocument(document.id)
    setDetailDocument(null)
    newChat()
    sendQuestion(`Help me understand ${document.name}.`, { documentId: document.id })
  }
  const removeFromWorkspace = (id) => {
    removeDocument(id)
    if (selectedDocumentId === id) setSelectedDocument(null)
    hotToast.success('Document removed from this workspace.')
  }
  const showDeleteNotice = async (document) => {
    try {
      await deleteDocument(document.id)
      removeFromWorkspace(document.id)
    } catch (reason) {
      hotToast.error(reason.message || 'Could not delete the document.')
    }
  }

  const selectedContext = selectedDocumentId || 'all'
  const selectedDocument = documents.find((document) => document.id === selectedDocumentId)
  const toggleTheme = () => setTheme((value) => value === 'dark' ? 'light' : 'dark')

  return (
    <div className={`app-shell ${theme === 'light' ? 'theme-light' : 'theme-dark'}`}>
      <Sidebar documents={documents} uploads={uploads} onFiles={handleFiles} onRetryUpload={retryUpload} onOpenDocument={setDetailDocument} collapsed={!sidebarOpen} onToggle={toggleSidebar} fileInputRef={fileInputRef} />
      <div className="workspace">
        <TopBar onSearch={() => setSearchOpen(true)} theme={theme} onThemeToggle={toggleTheme} apiStatus={apiStatus} />
        <ContextBar documents={documents} selectedContext={selectedContext} onSelect={(value) => setSelectedDocument(value === 'all' ? null : value)} />
        <Routes>
          <Route path="/" element={<HomePage documents={documents} onSend={sendQuestion} onNewChat={startNewConversation} onOpenDocument={setDetailDocument} onSearch={() => setSearchOpen(true)} onUpload={() => fileInputRef.current?.click()} />} />
          <Route path="/chat" element={<ChatPage messages={messages} loading={loading} onSend={sendQuestion} onStop={stopResponse} onRegenerate={regenerate} onOpenDocument={setDetailDocument} documents={documents} onSearch={() => setSearchOpen(true)} />} />
          <Route path="/knowledge" element={<KnowledgePage documents={documents} onOpenDocument={setDetailDocument} onDelete={showDeleteNotice} onSearch={() => setSearchOpen(true)} />} />
          <Route path="/history" element={<HistoryPage conversations={chats} onOpenChat={openConversation} onNewChat={startNewConversation} />} />
          <Route path="/settings" element={<SettingsPage theme={theme} onThemeToggle={toggleTheme} streamingEnabled={streamingEnabled} onStreamingToggle={() => setStreamingEnabled(!streamingEnabled)} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {searchOpen && <SemanticSearchModal documents={documents} initialDocumentId={selectedDocument?.id} onClose={() => setSearchOpen(false)} onOpenDocument={(document) => { setSearchOpen(false); setDetailDocument(document) }} />}
      {detailDocument && <DocumentDetailModal document={detailDocument} onClose={() => setDetailDocument(null)} onChat={openChatForDocument} onRemoved={removeFromWorkspace} />}
    </div>
  )
}

export default function App() {
  const token = useAuthStore((state) => state.token)
  return (
    <>
      <Routes>
        <Route path="/login" element={token ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/register" element={token ? <Navigate to="/" replace /> : <Register />} />
        <Route path="*" element={<ProtectedRoute><WorkspaceApp /></ProtectedRoute>} />
      </Routes>
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
    </>
  )
}