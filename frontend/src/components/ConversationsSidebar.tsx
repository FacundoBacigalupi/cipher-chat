import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { conversationMemberId, createDirectConversation, listConversations, Conversation } from '../api/conversationsApi'
import { searchUsers, updateMyStatus, UserPublicProfile } from '../api/usersApi'
import { useAuthStore } from '../store/authStore'
import { initials, PresenceStatus } from '../utils/profilePrefs'
import { loadMessages } from '../db/messageStore'
import { getVerification } from '../api/verificationsApi'

interface Props {
  activeConversationId?: string
  variant?: 'static' | 'drawer' | 'full'
  open?: boolean
  onClose?: () => void
  onConversationSelect?: () => void
}

let cachedConversations: Conversation[] = []
let cachedConversationMeta: Record<string, ConversationMeta> = {}
let cachedLoaded = false

export default function ConversationsSidebar({
  activeConversationId,
  variant = 'static',
  open = false,
  onClose,
  onConversationSelect,
}: Props) {
  const navigate = useNavigate()
  const username = useAuthStore((s) => s.username)
  const userTag = useAuthStore((s) => s.userTag)
  const avatarDataUrl = useAuthStore((s) => s.avatarDataUrl)
  const presenceStatus = useAuthStore((s) => s.presenceStatus)
  const setPresenceStatus = useAuthStore((s) => s.setPresenceStatus)
  const userId = useAuthStore((s) => s.userId)
  const [conversations, setConversations] = useState<Conversation[]>(cachedConversations)
  const [conversationMeta, setConversationMeta] = useState<Record<string, ConversationMeta>>(cachedConversationMeta)
  const [loaded, setLoaded] = useState(cachedLoaded)
  const [pendingUnread, setPendingUnread] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserPublicProfile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [statusOpen, setStatusOpen] = useState(false)

  useEffect(() => {
    const update = () => {
      refreshConversations().catch(console.error)
    }
    window.addEventListener('cipher-profile-updated', update)
    window.addEventListener('cipher-contact-updated', update)
    return () => {
      window.removeEventListener('cipher-profile-updated', update)
      window.removeEventListener('cipher-contact-updated', update)
    }
  }, [])

  useEffect(() => {
    refreshConversations().catch(console.error)
  }, [activeConversationId])

  useEffect(() => {
    const refresh = () => refreshConversations().catch(console.error)
    window.addEventListener('cipher-messages-updated', refresh)
    window.addEventListener('cipher-conversations-updated', refresh)
    window.addEventListener('cipher-conversation-removed', refresh)
    return () => {
      window.removeEventListener('cipher-messages-updated', refresh)
      window.removeEventListener('cipher-conversations-updated', refresh)
      window.removeEventListener('cipher-conversation-removed', refresh)
    }
  }, [])

  // Real-time unread dot for messages arriving in background conversations
  useEffect(() => {
    const handler = (e: Event) => {
      const convId = (e as CustomEvent<{ conversationId: string }>).detail.conversationId
      if (convId && convId !== activeConversationId) {
        setPendingUnread((prev) => new Set([...prev, convId]))
      }
    }
    window.addEventListener('cipher-background-envelope', handler)
    return () => window.removeEventListener('cipher-background-envelope', handler)
  }, [activeConversationId])

  useEffect(() => {
    setError(null)
    if (query.trim().length < 2) {
      setResults([])
      return
    }

    const timer = setTimeout(() => {
      searchUsers(query.trim())
        .then((users) => setResults(users.filter((u) => u.id !== userId)))
        .catch((err) => {
          console.error(err)
          setError('Search failed')
        })
    }, 250)

    return () => clearTimeout(timer)
  }, [query, userId])

  async function openDirect(recipientId: string) {
    setError(null)
    try {
      const conv = await createDirectConversation(recipientId)
      setQuery('')
      setResults([])
      onConversationSelect?.()
      navigate(`/chat/${conv.conversationId}`, { state: { fromConversations: true } })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Could not open conversation')
    }
  }

  async function refreshConversations() {
    const items = await listConversations()
    const metaEntries = await Promise.all(items.map(async (conv) => {
      const messages = await loadMessages(conv.conversationId, 20)
      const other = conv.type === 'DIRECT'
        ? conv.members.find((m) => conversationMemberId(m) !== userId)
        : null
      const verification = other ? await getVerification(conversationMemberId(other)) : null
      const last = messages[messages.length - 1]
      const unread = messages.some((m) => m.senderId !== userId && m.status !== 'read')
      return [conv.conversationId, {
        lastTimestamp: last?.timestamp ?? new Date(conv.createdAt).getTime(),
        lastPreview: last?.plaintext ?? '',
        unread,
        verified: verification?.verified ?? false,
      }] as const
    }))
    const meta = Object.fromEntries(metaEntries)
    const sorted = [...items].sort((a, b) =>
      (meta[b.conversationId]?.lastTimestamp ?? 0) - (meta[a.conversationId]?.lastTimestamp ?? 0),
    )
    cachedConversationMeta = meta
    cachedConversations = sorted
    cachedLoaded = true
    setConversationMeta(meta)
    setConversations(sorted)
    setLoaded(true)
  }

  function otherMember(conv: Conversation) {
    return conv.members.find((m) => conversationMemberId(m) !== userId)
  }

  function openConversation(conversationId: string) {
    setPendingUnread((prev) => { const n = new Set(prev); n.delete(conversationId); return n })
    onConversationSelect?.()
    navigate(`/chat/${conversationId}`, { state: { fromConversations: true } })
  }

  const sidebarStyle = {
    ...styles.sidebar,
    ...(variant === 'drawer' ? {
      ...styles.drawerSidebar,
      transform: open ? 'translateX(0)' : 'translateX(-100%)',
    } : null),
    ...(variant === 'full' ? styles.fullSidebar : null),
  }

  return (
    <>
    {variant === 'drawer' && (
      <button
        type="button"
        aria-label="Close conversations"
        style={{
          ...styles.drawerBackdrop,
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
        }}
        onClick={onClose}
      />
    )}
    <aside style={sidebarStyle}>
      <div style={styles.search}>
        <input
          id="sidebar-user-search"
          name="userSearch"
          placeholder="Search users or tags"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {results.length > 0 && (
          <div style={styles.dropdown}>
            {results.map((u) => (
              <button key={u.id} style={styles.dropdownItem} onClick={() => openDirect(u.id)}>
                <span style={styles.avatar}>
                  {u.avatarDataUrl ? <img src={u.avatarDataUrl} alt="" style={styles.avatarImage} /> : initials(u.username)}
                </span>
                <span style={styles.resultText}>
                  <span style={styles.username}>{u.username}</span>
                  <span style={styles.tagLine}>@{u.userTag}</span>
                  <span style={styles.statusLine}>
                    <span style={{ ...styles.statusDot, background: statusColor(u.presenceStatus ?? 'online') }} />
                    {statusLabel(u.presenceStatus ?? 'online')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
        {error && <p style={styles.error}>{error}</p>}
      </div>

      <div style={styles.list}>
        {conversations.map((conv) => {
          const isGroup = conv.type === 'GROUP'
          const other = isGroup ? null : otherMember(conv)
          const active = conv.conversationId === activeConversationId
          const meta = conversationMeta[conv.conversationId]
          const hasUnread = meta?.unread || pendingUnread.has(conv.conversationId)
          const displayName = isGroup ? (conv.name ?? 'Group') : (other?.username ?? 'Unknown')
          return (
            <button
              key={conv.conversationId}
              style={{ ...styles.convItem, ...(active ? styles.convItemActive : null) }}
              onClick={() => openConversation(conv.conversationId)}
            >
              <span style={{ ...styles.avatar, ...(isGroup && !conv.avatarDataUrl ? styles.groupAvatar : null) }}>
                {(isGroup ? conv.avatarDataUrl : other?.avatarDataUrl)
                  ? <img src={(isGroup ? conv.avatarDataUrl : other?.avatarDataUrl)!} alt="" style={styles.avatarImage} />
                  : initials(displayName)}
              </span>
              <span style={styles.convText}>
                <span style={styles.usernameRow}>
                  <span style={styles.username}>{displayName}</span>
                  {!isGroup && meta?.verified && <VerifiedIcon />}
                  {hasUnread && <span style={styles.unreadDot} title="Unread messages" />}
                </span>
                <span style={styles.lastMessage}>
                  {isGroup ? (
                    <span style={styles.previewText}>{conv.members.length} Members</span>
                  ) : (
                    <>
                      <span style={{ ...styles.statusDot, background: statusColor(other?.presenceStatus ?? 'online') }} />
                      {statusLabel(other?.presenceStatus ?? 'online')}
                      <span style={styles.previewText}>@{other?.userTag ?? 'unknown'}</span>
                    </>
                  )}
                </span>
              </span>
            </button>
          )
        })}
        {loaded && conversations.length === 0 && <p style={styles.empty}>No conversations yet.</p>}
      </div>
      <div style={styles.profile}>
        <span style={styles.profileAvatar}>
          {avatarDataUrl ? <img src={avatarDataUrl} alt="" style={styles.profileImage} /> : initials(username)}
        </span>
        <div style={styles.profileText}>
          <span style={styles.profileName}>{username}</span>
          <span style={styles.profileTag}>@{userTag}</span>
          <button style={styles.statusButton} onClick={() => setStatusOpen((open) => !open)}>
            <span style={{ ...styles.statusDot, background: statusColor(presenceStatus) }} />
            {statusLabel(presenceStatus)}
          </button>
          {statusOpen && (
            <div style={styles.statusMenu}>
              {(['online', 'busy', 'offline'] as PresenceStatus[]).map((option) => (
                <button
                  key={option}
                  style={styles.statusOption}
                  onClick={async () => {
                    const user = await updateMyStatus(option)
                    setPresenceStatus(user.presenceStatus ?? option)
                    setStatusOpen(false)
                    window.dispatchEvent(new Event('cipher-profile-updated'))
                  }}
                >
                  <span style={{ ...styles.statusDot, background: statusColor(option) }} />
                  {statusLabel(option)}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          style={styles.editProfileBtn}
          onClick={() => window.dispatchEvent(new Event('cipher-open-profile-settings'))}
          title="Edit profile"
        >
          <EditIcon />
        </button>
      </div>
    </aside>
    </>
  )
}

interface ConversationMeta {
  lastTimestamp: number
  lastPreview: string
  unread: boolean
  verified: boolean
}

function EditIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="m4 16.8-.8 4 4-.8L18.7 8.5l-3.2-3.2L4 16.8Zm16.1-10.9a1.6 1.6 0 0 0 0-2.3l-.7-.7a1.6 1.6 0 0 0-2.3 0l-.9.9 3.2 3.2.7-1.1Z" />
    </svg>
  )
}

function VerifiedIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-label="Verified" style={{ flexShrink: 0 }}>
      <path fill="var(--success)" d="m12 2 2.7 2.3 3.5-.5.7 3.5 2.8 2.1-1.6 3.1 1.6 3.1-2.8 2.1-.7 3.5-3.5-.5L12 23l-2.7-2.3-3.5.5-.7-3.5-2.8-2.1 1.6-3.1-1.6-3.1 2.8-2.1.7-3.5 3.5.5L12 2Z" />
      <path fill="#fff" d="m10.6 14.9 5.2-5.2 1.4 1.4-6.6 6.6-3.8-3.8 1.4-1.4 2.4 2.4Z" />
    </svg>
  )
}

function statusLabel(status: PresenceStatus): string {
  if (status === 'busy') return 'Busy'
  if (status === 'offline') return 'Offline'
  return 'Online'
}

function statusColor(status: PresenceStatus): string {
  if (status === 'busy') return '#ef4444'
  if (status === 'offline') return '#8a91a3'
  return '#22c55e'
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    width: 320,
    minWidth: 280,
    maxWidth: '34vw',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--surface)',
    borderRight: '1px solid var(--border)',
  },
  drawerBackdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 70,
    background: 'rgba(0,0,0,0.58)',
    transition: 'opacity 160ms ease',
  },
  drawerSidebar: {
    position: 'fixed',
    zIndex: 80,
    inset: '52px 0 0 0',
    width: '100%',
    minWidth: 0,
    maxWidth: 'none',
    borderRight: 'none',
    transition: 'transform 180ms ease',
  },
  fullSidebar: {
    width: '100%',
    minWidth: 0,
    maxWidth: 'none',
  },
  search: {
    position: 'relative',
    padding: 12,
    borderBottom: '1px solid var(--border)',
  },
  dropdown: {
    position: 'absolute',
    top: 50,
    left: 12,
    right: 12,
    zIndex: 10,
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownItem: {
    width: '100%',
    minHeight: 42,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    background: 'none',
    color: 'var(--text)',
    borderBottom: '1px solid var(--border)',
    textAlign: 'left',
  },
  resultText: { minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 },
  list: { flex: 1, overflowY: 'auto', padding: '8px' },
  convItem: {
    width: '100%',
    minHeight: 48,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    borderRadius: 8,
    background: 'none',
    color: 'var(--text)',
    textAlign: 'left',
  },
  convItemActive: {
    background: 'var(--surface2)',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'var(--accent)',
    color: '#fff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    flexShrink: 0,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%', objectFit: 'cover' },
  groupAvatar: { background: '#7c3aed' },
  username: {
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  convText: { minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 },
  usernameRow: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
  lastMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    color: 'var(--text-muted)',
    fontSize: 12,
  },
  statusLine: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    color: 'var(--text-muted)',
    fontSize: 12,
  },
  tagLine: { color: 'var(--text-muted)', fontSize: 12 },
  previewText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: 'var(--accent)',
    flexShrink: 0,
  },
  empty: {
    padding: '12px 8px',
    color: 'var(--text-muted)',
    fontSize: 13,
  },
  profile: {
    minHeight: 58,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderTop: '1px solid var(--border)',
    background: 'var(--surface)',
    position: 'relative',
  },
  profileAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--accent)',
    color: '#fff',
    fontWeight: 900,
    flexShrink: 0,
  },
  profileImage: { width: '100%', height: '100%', objectFit: 'cover' },
  profileText: { minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' },
  profileName: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 700 },
  profileTag: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: 11 },
  statusButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    background: 'none',
    color: 'var(--text-muted)',
    fontSize: 12,
    padding: 0,
    textAlign: 'left',
  },
  statusDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  statusMenu: {
    position: 'absolute',
    left: 0,
    bottom: 40,
    zIndex: 20,
    minWidth: 128,
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 4,
    boxShadow: '0 12px 40px rgba(0,0,0,0.28)',
  },
  statusOption: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: 'none',
    color: 'var(--text)',
    padding: '7px 8px',
    borderRadius: 6,
    textAlign: 'left',
  },
  editProfileBtn: {
    marginLeft: 'auto',
    flexShrink: 0,
    background: 'var(--surface2)',
    color: 'var(--text-muted)',
    borderRadius: 6,
    width: 30,
    height: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    fontSize: 12,
    fontWeight: 700,
  },
  error: { color: 'var(--danger)', fontSize: 13, margin: '8px 0 0' },
}
