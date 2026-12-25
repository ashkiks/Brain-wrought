import { MessageSquareText, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useConversationStore } from '../store/conversationStore'

export default function ChatsPanel({ collapsed = false }: { collapsed?: boolean }) {
  const chats = useConversationStore((state) => state.chats)
  const activeChatId = useConversationStore((state) => state.activeChatId)
  const newChat = useConversationStore((state) => state.newChat)
  const selectChat = useConversationStore((state) => state.selectChat)
  const deleteChat = useConversationStore((state) => state.deleteChat)
  const navigate = useNavigate()

  const startChat = () => {
    newChat()
    navigate('/chat')
  }

  if (collapsed) return null
  return (
    <section className="chats-panel" aria-label="Chats">
      <div className="chats-heading"><span>CHATS</span><button onClick={startChat} aria-label="New chat" title="New chat"><Plus size={16} /></button></div>
      <button className="new-chat-button" onClick={startChat}><Plus size={15} /> New chat</button>
      <div className="chat-list">
        {chats.map((chat) => (
          <div className={`chat-list-item ${chat.id === activeChatId ? 'active' : ''}`} key={chat.id}>
            <button className="chat-list-select" onClick={() => { void selectChat(chat.id); navigate('/chat') }} title={chat.title}>
              <MessageSquareText size={15} /><span>{chat.title}</span>
            </button>
            <button className="chat-list-delete" onClick={() => { void deleteChat(chat.id) }} aria-label={`Delete ${chat.title}`} title="Delete chat"><Trash2 size={14} /></button>
          </div>
        ))}
        {!chats.length && <p className="chats-empty">Your conversations will appear here.</p>}
      </div>
    </section>
  )
}