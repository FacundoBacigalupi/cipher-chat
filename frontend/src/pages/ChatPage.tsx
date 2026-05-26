import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { conversationMemberId, getConversation, Conversation, updateGroupDetails, addGroupMember, leaveGroupConversation } from '../api/conversationsApi'
import { getMessageHistory, getHistoryEnvelopes, getMemberKeys, sendMessage, markRead, deleteMessage } from '../api/messagesApi'
import { loadMessages, markConversationRead, removeMessage, saveMessage, MessageRecord } from '../db/messageStore'
import { loadPrivateKey } from '../db/keyStore'
import { encryptForKey } from '../crypto/e2eBox'
import { uuidv4 } from '../utils/uuid'
import { processEnvelope, processHistoryEnvelope } from '../websocket/envelopeProcessor'
import MessageBubble from '../components/MessageBubble'
import KeyChangeWarning from '../components/KeyChangeWarning'
import ConversationsSidebar from '../components/ConversationsSidebar'
import AppTopBar from '../components/AppTopBar'
import { PresenceStatus, initials } from '../utils/profilePrefs'
import { getVerification } from '../api/verificationsApi'
import { searchUsers, UserPublicProfile } from '../api/usersApi'
import useIsMobile from '../hooks/useIsMobile'

const MAX_FILE_BYTES = 2 * 1024 * 1024
const PAGE_SIZE = 50

function resizeImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const size = 192
      const canvas = document.createElement('canvas')
      canvas.width = size; canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Canvas unavailable')); return }
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')) }
    img.src = url
  })
}

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const userId = useAuthStore((s) => s.userId!)
  const deviceId = useAuthStore((s) => s.deviceId!)
  const myUsername = useAuthStore((s) => s.username)
  const myAvatarDataUrl = useAuthStore((s) => s.avatarDataUrl)
  const isMobile = useIsMobile()

  const [conv, setConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<MessageRecord[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recipientVerified, setRecipientVerified] = useState(false)
  const [memberVerifications, setMemberVerifications] = useState<Record<string, boolean>>({})
  const [returningToList, setReturningToList] = useState(false)
  const [enteringFromList, setEnteringFromList] = useState(() => {
    const state = location.state as { fromConversations?: boolean } | null
    return Boolean(state?.fromConversations)
  })

  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [addMemberQuery, setAddMemberQuery] = useState('')
  const [addMemberResults, setAddMemberResults] = useState<UserPublicProfile[]>([])
  const [membersOpen, setMembersOpen] = useState(false)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const [actionMessage, setActionMessage] = useState<MessageRecord | null>(null)
  const [messageSheetDragY, setMessageSheetDragY] = useState(0)

  const messagesRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)
  const groupAvatarInputRef = useRef<HTMLInputElement>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const returnTimerRef = useRef<number | null>(null)
  const addMemberSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const messageSheetTouchStartRef = useRef<number | null>(null)
  // true = scroll to bottom after next messages state update
  const scrollDownOnUpdate = useRef(true)

  const isGroup = conv?.type === 'GROUP'
  const otherMember = !isGroup ? conv?.members.find((m) => conversationMemberId(m) !== userId) : undefined
  const recipientId = otherMember ? conversationMemberId(otherMember) : undefined

  // ── helpers ──────────────────────────────────────────────────────────────

  function isNearBottom(): boolean {
    const el = messagesRef.current
    if (!el) return true
    return el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  async function appendSystemMessage(message: MessageRecord) {
    await saveMessage(message)
    scrollDownOnUpdate.current = isNearBottom()
    setMessages((prev) => prev.some((m) => m.id === message.id) ? prev : [...prev, message])
    window.dispatchEvent(new Event('cipher-messages-updated'))
  }

// ── initial load (per conversationId) ────────────────────────────────────

  useEffect(() => {
    if (!conversationId) return
    setMessages([])
    setHasMore(false)
    setLoadingMore(false)
    scrollDownOnUpdate.current = true

    getConversation(conversationId).then(setConv).catch(console.error)

    loadMessages(conversationId, PAGE_SIZE)
      .then(async (page) => {
        setMessages(page)
        setHasMore(page.length === PAGE_SIZE)

        // New device: no cached messages → restore full history from history envelopes
        if (page.length === 0) {
          const historyEnvs = await getHistoryEnvelopes(conversationId)
          for (const env of historyEnvs) {
            await processHistoryEnvelope(env)
          }
        }

        // Sync device envelopes for any messages not yet in IndexedDB
        const history = await getMessageHistory(conversationId, undefined, PAGE_SIZE)
        const envelopeIdsToMarkRead: string[] = []
        for (const item of [...history].reverse()) {
          for (const env of item.envelopes.filter((e) => e.recipientDeviceId === deviceId)) {
            envelopeIdsToMarkRead.push(env.envelopeId)
            await processEnvelope(env)
          }
        }
        if (envelopeIdsToMarkRead.length > 0) {
          markRead(envelopeIdsToMarkRead).catch(console.error)
        }

        const refreshed = await loadMessages(conversationId, PAGE_SIZE)
        setMessages(refreshed)
        setHasMore(refreshed.length === PAGE_SIZE)
        await markConversationRead(conversationId, userId)
        window.dispatchEvent(new Event('cipher-messages-updated'))
        if (!isMobile) requestAnimationFrame(() => messageInputRef.current?.focus())
      })
      .catch(console.error)
  }, [conversationId, deviceId, isMobile, userId])

  // Scroll to bottom after messages update.
  // Guard messages.length === 0 so the flag isn't consumed by the empty-reset that happens
  // before loadMessages resolves (which would leave scrollDownOnUpdate=false when real messages arrive).
  useEffect(() => {
    if (!scrollDownOnUpdate.current || messages.length === 0) return
    scrollDownOnUpdate.current = false
    const el = messagesRef.current
    if (!el) return
    // rAF ensures flex layout is fully computed before reading scrollHeight
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages])

  // ── load older messages when scrolled to top ──────────────────────────────

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !conversationId) return
    const container = messagesRef.current
    if (!container) return

    const savedHeight = container.scrollHeight
    const savedTop = container.scrollTop

    setLoadingMore(true)
    try {
      const oldest = messages[0]?.timestamp
      const page = await loadMessages(conversationId, PAGE_SIZE, oldest)
      if (page.length === 0) { setHasMore(false); return }
      setMessages((prev) => [...page, ...prev])
      setHasMore(page.length === PAGE_SIZE)
      // Restore scroll position so the view doesn't jump
      requestAnimationFrame(() => {
        if (container) container.scrollTop = container.scrollHeight - savedHeight + savedTop
      })
    } finally {
      setLoadingMore(false)
    }
  }, [loadingMore, hasMore, conversationId, messages])

  useEffect(() => {
    const container = messagesRef.current
    if (!container) return
    const onScroll = () => {
      if (container.scrollTop < 120) loadMore()
    }
    container.addEventListener('scroll', onScroll, { passive: true })
    return () => container.removeEventListener('scroll', onScroll)
  }, [loadMore])

  // ── profile / verification refresh ───────────────────────────────────────

  useEffect(() => {
    if (!recipientId) { setRecipientVerified(false); return }
    const refresh = () => {
      getVerification(recipientId)
        .then((v) => setRecipientVerified(v.verified))
        .catch(console.error)
    }
    refresh()
    window.addEventListener('cipher-contact-updated', refresh)
    return () => window.removeEventListener('cipher-contact-updated', refresh)
  }, [recipientId])

  useEffect(() => {
    if (!conv || conv.type !== 'GROUP' || !userId) {
      setMemberVerifications({})
      return
    }

    const memberIds = conv.members
      .map(conversationMemberId)
      .filter((id) => id !== userId)

    if (memberIds.length === 0) {
      setMemberVerifications({})
      return
    }

    let cancelled = false
    Promise.all(memberIds.map(async (id) => {
      const verification = await getVerification(id)
      return [id, verification.verified] as const
    }))
      .then((entries) => {
        if (!cancelled) setMemberVerifications(Object.fromEntries(entries))
      })
      .catch(console.error)

    return () => { cancelled = true }
  }, [conv, userId])

  useEffect(() => {
    if (!conversationId) return
    const refresh = () => getConversation(conversationId)
      .then(setConv)
      .catch((err) => {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status === 403) {
          navigate('/', { replace: true })
          return
        }
        console.error(err)
      })
    window.addEventListener('cipher-profile-updated', refresh)
    window.addEventListener('cipher-conversations-updated', refresh)
    return () => {
      window.removeEventListener('cipher-profile-updated', refresh)
      window.removeEventListener('cipher-conversations-updated', refresh)
    }
  }, [conversationId, navigate])

  // ── Incoming envelopes (dispatched by AppTopBar's global STOMP subscription) ──

  useEffect(() => {
    if (!conversationId) return
    const handler = async (e: Event) => {
      const detail = (e as CustomEvent<MessageRecord & { envelopeId?: string }>).detail
      if (detail.conversationId !== conversationId) return
      if (detail.envelopeId) markRead([detail.envelopeId]).catch(console.error)
      await markConversationRead(conversationId, userId)
      scrollDownOnUpdate.current = isNearBottom()
      setMessages((prev) => prev.some((m) => m.id === detail.id) ? prev : [...prev, detail])
    }
    window.addEventListener('cipher-message-stored', handler)
    return () => window.removeEventListener('cipher-message-stored', handler)
  }, [conversationId, userId])

  // ── cipher-message-deleted (broadcast by AppTopBar from server) ──────────

  useEffect(() => {
    if (!conversationId) return
    const handler = (e: Event) => {
      const { messageId, conversationId: convId } = (e as CustomEvent<{ messageId: string; conversationId: string }>).detail
      if (convId !== conversationId) return
      setMessages((prev) => prev.filter((m) => m.id !== messageId))
    }
    window.addEventListener('cipher-message-deleted', handler)
    return () => window.removeEventListener('cipher-message-deleted', handler)
  }, [conversationId])

  useEffect(() => {
    if (!conversationId) return
    const handler = (e: Event) => {
      const { conversationId: convId } = (e as CustomEvent<{ conversationId: string }>).detail
      if (convId === conversationId) navigate('/', { replace: true })
    }
    window.addEventListener('cipher-conversation-removed', handler)
    return () => window.removeEventListener('cipher-conversation-removed', handler)
  }, [conversationId, navigate])

  useEffect(() => {
    if (!conversationId) return
    const handler = async (e: Event) => {
      const detail = (e as CustomEvent<{
        type: 'CONVERSATION_MEMBER_JOINED' | 'CONVERSATION_MEMBER_LEFT'
        conversationId: string
        user: { id: string; username: string }
        createdAt?: string
      }>).detail
      if (detail.conversationId !== conversationId) return

      const timestamp = detail.createdAt ? new Date(detail.createdAt).getTime() : Date.now()
      const verb = detail.type === 'CONVERSATION_MEMBER_JOINED' ? 'joined the group' : 'left the group'
      const record: MessageRecord = {
        id: `system:${detail.type}:${detail.conversationId}:${detail.user.id}:${timestamp}`,
        conversationId,
        senderId: 'system',
        plaintext: `${detail.user.username} ${verb}`,
        timestamp,
        expiresAt: null,
        status: 'delivered',
        system: true,
      }
      await appendSystemMessage(record)
    }
    window.addEventListener('cipher-group-event', handler)
    return () => window.removeEventListener('cipher-group-event', handler)
  }, [conversationId])

  // ── cipher-message-status-updated (read receipts from AppTopBar) ──────────

  useEffect(() => {
    const handler = (e: Event) => {
      const { messageId, status } = (e as CustomEvent<{ messageId: string; status: MessageRecord['status'] }>).detail
      setMessages((prev) => prev.map((m) => m.id === messageId ? { ...m, status } : m))
    }
    window.addEventListener('cipher-message-status-updated', handler)
    return () => window.removeEventListener('cipher-message-status-updated', handler)
  }, [])

  // ── delete handler ─────────────────────────────────────────────────────────

  const handleDeleteMessage = useCallback(async (messageId: string) => {
    if (!conversationId) return
    setMessages((prev) => prev.filter((m) => m.id !== messageId))
    try {
      await removeMessage(messageId)
      await deleteMessage(conversationId, messageId)
    } catch (err) {
      console.error('[CipherChat] Delete failed', err)
    }
  }, [conversationId])

  // ── mobile animation ──────────────────────────────────────────────────────

  useEffect(() => {
    const state = location.state as { fromConversations?: boolean } | null
    if (!isMobile || !state?.fromConversations) { setEnteringFromList(false); return }
    setEnteringFromList(true)
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setEnteringFromList(false)))
    return () => cancelAnimationFrame(frame)
  }, [conversationId, isMobile, location.state])

  useEffect(() => () => {
    if (returnTimerRef.current !== null) clearTimeout(returnTimerRef.current)
  }, [])

  // ── send ──────────────────────────────────────────────────────────────────

  async function sendEncryptedContent(content: string, messageType: 'TEXT' | 'FILE'): Promise<boolean> {
    if (!content) return false
    if (!conversationId || !conv) {
      setError('Conversation is still loading. Try again in a moment.')
      return false
    }
    if (!deviceId) {
      setError('No active device is selected. Sign in again from this browser.')
      return false
    }

    setSending(true)
    setError(null)
    try {
      const myDhPriv = await loadPrivateKey('identity:dh:private')
      if (!myDhPriv) throw new Error('Missing local encryption keys. Sign in again from this browser to register it as a device.')

      const memberKeys = await getMemberKeys(conversationId)

      // Encrypt for each recipient device (excluding my own device)
      const deviceEnvelopes = await Promise.all(
        memberKeys.devices
          .filter((dk) => dk.deviceId !== deviceId)
          .map(async (dk) => {
            const enc = await encryptForKey(content, dk.dhPublicKey, myDhPriv)
            return { recipientDeviceId: dk.deviceId, ...enc }
          }),
      )

      // Encrypt for each user's history key (including myself for sent-message history)
      const historyEnvelopes = await Promise.all(
        memberKeys.historyKeys
          .filter((hk) => hk.historyDhPublicKey != null)
          .map(async (hk) => {
            const enc = await encryptForKey(content, hk.historyDhPublicKey!, myDhPriv)
            return { recipientUserId: hk.userId, ...enc }
          }),
      )

      const msgResp = await sendMessage(conversationId, deviceId, {
        clientMessageId: uuidv4(),
        messageType,
        deviceEnvelopes,
        historyEnvelopes,
      })

      const localMsg: MessageRecord = {
        id: msgResp.messageId,
        conversationId,
        senderId: userId,
        plaintext: content,
        timestamp: new Date(msgResp.createdAt).getTime(),
        expiresAt: null,
        status: 'sent',
      }
      await saveMessage(localMsg)
      // Sent messages always scroll down
      scrollDownOnUpdate.current = true
      setMessages((prev) => prev.some((m) => m.id === localMsg.id) ? prev : [...prev, localMsg])
      window.dispatchEvent(new Event('cipher-messages-updated'))
      return true
    } catch (err) {
      console.error('[CipherChat] Send failed', err)
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? (err instanceof Error ? err.message : 'Message could not be sent'))
      return false
    } finally {
      setSending(false)
    }
  }

  async function handleSend() {
    const text = input.trim()
    if (!text || sending) return
    const sent = await sendEncryptedContent(text, 'TEXT')
    if (sent) {
      setInput('')
      // rAF ensures focus runs after React re-renders (disabled state toggle can blur the input)
      requestAnimationFrame(() => messageInputRef.current?.focus())
    }
  }

  async function handleFileSelected(file: File) {
    setError(null)
    if (file.size > MAX_FILE_BYTES) { setError('Files must be 2 MB or smaller for now'); return }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    await sendEncryptedContent(JSON.stringify({ kind: 'file', name: file.name, type: file.type || 'application/octet-stream', size: file.size, dataUrl }), 'FILE')
  }

  const groupName = conv?.name ?? 'Group'
  const otherUsername = otherMember?.username ?? '...'
  const otherInitial = otherUsername[0]?.toUpperCase() ?? '?'
  const groupMemberIds = conv?.type === 'GROUP'
    ? conv.members.map(conversationMemberId).filter((id) => id !== userId)
    : []
  const verifiedMemberCount = groupMemberIds.filter((id) => memberVerifications[id]).length

  // ── add-member search debounce ────────────────────────────────────────────

  useEffect(() => {
    if (addMemberSearchRef.current) clearTimeout(addMemberSearchRef.current)
    if (addMemberQuery.trim().length < 2) { setAddMemberResults([]); return }
    addMemberSearchRef.current = setTimeout(() => {
      searchUsers(addMemberQuery.trim())
        .then((users) => setAddMemberResults(
          users.filter((u) => u.id !== userId && !conv?.members.some((m) => conversationMemberId(m) === u.id))
        ))
        .catch(console.error)
    }, 250)
    return () => { if (addMemberSearchRef.current) clearTimeout(addMemberSearchRef.current) }
  }, [addMemberQuery, userId, conv?.members])

  // ── group header actions ──────────────────────────────────────────────────

  async function handleGroupAvatarChange(file: File) {
    if (!conversationId) return
    try {
      const dataUrl = await resizeImage(file)
      const updated = await updateGroupDetails(conversationId, null, dataUrl)
      setConv(updated)
    } catch (err) {
      console.error('[CipherChat] Avatar update failed', err)
    }
  }

  async function handleGroupNameSave() {
    if (!conversationId) return
    setEditingName(false)
    const trimmed = nameInput.trim()
    if (!trimmed || trimmed === groupName) return
    try {
      const updated = await updateGroupDetails(conversationId, trimmed, null)
      setConv(updated)
    } catch (err) {
      console.error('[CipherChat] Name update failed', err)
    }
  }

  async function handleAddMember(user: UserPublicProfile) {
    if (!conversationId) return
    setAddMemberOpen(false)
    setAddMemberQuery('')
    setAddMemberResults([])
    try {
      const updated = await addGroupMember(conversationId, user.id)
      setConv(updated)
      window.dispatchEvent(new Event('cipher-conversations-updated'))
    } catch (err) {
      console.error('[CipherChat] Add member failed', err)
    }
  }

  async function handleLeaveGroup() {
    if (!conversationId || !conv || conv.type !== 'GROUP') return
    try {
      await leaveGroupConversation(conversationId)
      setLeaveConfirmOpen(false)
      navigate('/', { replace: true })
    } catch (err) {
      console.error('[CipherChat] Leave group failed', err)
      setError('Could not leave group')
    }
  }

  function returnToConversations() {
    if (!isMobile || returningToList) return
    setReturningToList(true)
    returnTimerRef.current = window.setTimeout(() => navigate('/'), 230)
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!isMobile || !touchStartRef.current) return
    const touch = e.changedTouches[0]
    const deltaX = touch.clientX - touchStartRef.current.x
    const deltaY = Math.abs(touch.clientY - touchStartRef.current.y)
    touchStartRef.current = null
    if (deltaX > 70 && deltaY < 60) returnToConversations()
  }

  function closeMessageActions() {
    setActionMessage(null)
    setMessageSheetDragY(0)
    messageSheetTouchStartRef.current = null
  }

  function handleMessageSheetTouchStart(e: React.TouchEvent) {
    messageSheetTouchStartRef.current = e.touches[0].clientY
    setMessageSheetDragY(0)
  }

  function handleMessageSheetTouchMove(e: React.TouchEvent) {
    if (messageSheetTouchStartRef.current === null) return
    const deltaY = e.touches[0].clientY - messageSheetTouchStartRef.current
    setMessageSheetDragY(Math.max(0, deltaY))
  }

  function handleMessageSheetTouchEnd() {
    if (messageSheetDragY > 80) closeMessageActions()
    else setMessageSheetDragY(0)
    messageSheetTouchStartRef.current = null
  }

  async function deleteActionMessage() {
    if (!actionMessage) return
    const id = actionMessage.id
    closeMessageActions()
    await handleDeleteMessage(id)
  }

  return (
    <div style={styles.layout}>
      <AppTopBar />
      <div style={{ ...styles.body, ...(isMobile ? styles.mobileBody : null) }}>
        {isMobile && <ConversationsSidebar activeConversationId={conversationId} variant="full" />}
        {!isMobile && <ConversationsSidebar activeConversationId={conversationId} />}
        <main
          style={{
            ...styles.chat,
            ...(isMobile ? styles.mobileChat : null),
            transform: isMobile && (returningToList || enteringFromList) ? 'translateX(100%)' : 'translateX(0)',
          }}
          onTouchStart={(e) => { const t = e.touches[0]; touchStartRef.current = { x: t.clientX, y: t.clientY } }}
          onTouchEnd={handleTouchEnd}
        >
          <div style={styles.header}>
            {isMobile && (
              <button type="button" style={styles.backBtn} onClick={returnToConversations} title="Back">
                <BackIcon />
              </button>
            )}
            {isGroup ? (
              <>
                <button
                  type="button"
                  style={{ ...styles.headerAvatar, background: conv?.avatarDataUrl ? 'transparent' : '#7c3aed', padding: 0, cursor: 'pointer' }}
                  onClick={() => groupAvatarInputRef.current?.click()}
                  title="Change group image"
                >
                  {conv?.avatarDataUrl
                    ? <img src={conv.avatarDataUrl} alt="" style={styles.headerAvatarImage} />
                    : groupName[0]?.toUpperCase() ?? 'G'}
                </button>
                <input
                  ref={groupAvatarInputRef}
                  type="file" accept="image/*" style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.currentTarget.value = ''
                    if (file) handleGroupAvatarChange(file).catch(console.error)
                  }}
                />
                <div style={styles.headerNameBlock}>
                  {editingName ? (
                    <input
                      autoFocus
                      style={styles.nameEditInput}
                      value={nameInput}
                      maxLength={100}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleGroupNameSave()
                        if (e.key === 'Escape') setEditingName(false)
                      }}
                      onBlur={handleGroupNameSave}
                    />
                  ) : (
                    <span
                      style={{ ...styles.nameRow, cursor: 'pointer' }}
                      onClick={() => { setNameInput(groupName); setEditingName(true) }}
                      title="Edit group name"
                    >
                      <span style={styles.name}>{groupName}</span>
                      <EditIcon />
                    </span>
                  )}
                  <div style={styles.membersWrap}>
                    <button
                      type="button"
                      style={styles.headerStatus}
                      onClick={() => setMembersOpen((open) => !open)}
                      title="Show members"
                    >
                      {conv?.members.length ?? 0} Members
                      {groupMemberIds.length > 0 && (
                        <span> · {verifiedMemberCount}/{groupMemberIds.length} verified</span>
                      )}
                    </button>
                    {membersOpen && (
                      <div style={styles.membersPopup}>
                        {conv?.members.map((member) => (
                          <div key={conversationMemberId(member)} style={styles.memberItem}>
                            <span style={styles.memberAvatar}>
                              {member.avatarDataUrl
                                ? <img src={member.avatarDataUrl} alt="" style={styles.memberAvatarImage} />
                                : initials(member.username)}
                            </span>
                            <span style={styles.memberText}>
                              <span>{member.username}</span>
                              <span style={styles.memberTag}>@{member.userTag}</span>
                            </span>
                            {conversationMemberId(member) === userId ? (
                              <span style={styles.selfBadge}>You</span>
                            ) : (
                              <button
                                type="button"
                                style={memberVerifications[conversationMemberId(member)] ? styles.verifiedBadge : styles.unverifiedBadge}
                                onClick={() => navigate(`/verify/${conversationMemberId(member)}`)}
                              >
                                {memberVerifications[conversationMemberId(member)] ? 'Verified' : 'Unverified'}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div style={styles.groupActions}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <button
                      type="button"
                      style={styles.addMemberBtn}
                      onClick={() => setAddMemberOpen((o) => !o)}
                      title="Add member"
                    >
                      <PersonAddIcon />
                    </button>
                  {addMemberOpen && (
                    <div style={styles.addMemberPopup}>
                      <input
                        autoFocus
                        placeholder="Search users…"
                        value={addMemberQuery}
                        style={styles.addMemberInput}
                        onChange={(e) => setAddMemberQuery(e.target.value)}
                      />
                      {addMemberResults.map((u) => (
                        <button key={u.id} type="button" style={styles.addMemberItem} onClick={() => handleAddMember(u)}>
                          <span style={styles.addMemberAvatar}>
                            {u.avatarDataUrl
                              ? <img src={u.avatarDataUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              : initials(u.username)}
                          </span>
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: 13 }}>
                            <span>{u.username}</span>
                            <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>@{u.userTag}</span>
                          </span>
                        </button>
                      ))}
                      {addMemberQuery.trim().length >= 2 && addMemberResults.length === 0 && (
                        <p style={styles.addMemberEmpty}>No users found</p>
                      )}
                    </div>
                  )}
                  </div>
                  <button
                    type="button"
                    style={styles.leaveGroupBtn}
                    onClick={() => setLeaveConfirmOpen(true)}
                    title="Leave group chat"
                  >
                    <LeaveIcon />
                    <span>Leave</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <span style={styles.headerAvatar}>
                  {otherMember?.avatarDataUrl
                    ? <img src={otherMember.avatarDataUrl} alt="" style={styles.headerAvatarImage} />
                    : otherInitial}
                </span>
                <button
                  type="button"
                  style={{ ...styles.headerNameBlock, ...(isMobile ? styles.headerNameButton : null) }}
                  onClick={() => { if (isMobile) returnToConversations() }}
                  title={isMobile ? 'Back to conversations' : undefined}
                >
                  <span style={styles.nameRow}>
                    <span style={styles.name}>{otherUsername}</span>
                    {recipientVerified && <VerifiedIcon />}
                  </span>
                  <span style={styles.headerStatus}>
                    <span style={{ ...styles.statusDot, background: statusColor(otherMember?.presenceStatus ?? 'online') }} />
                    {statusLabel(otherMember?.presenceStatus ?? 'online')}
                    <span> · @{otherMember?.userTag ?? 'unknown'}</span>
                  </span>
                </button>
                {recipientId && (
                  <button
                    style={recipientVerified ? styles.safeBtn : styles.insecureBtn}
                    onClick={() => navigate(`/verify/${recipientId}`)}
                    title="Verify identity"
                  >
                    {recipientVerified ? 'Verified' : 'Unverified'}
                  </button>
                )}
              </>
            )}
          </div>

          {!isGroup && recipientId && <KeyChangeWarning userId={recipientId} />}

          <div ref={messagesRef} style={styles.messages}>
            {/* Spacer pushes messages to bottom when content is shorter than the container */}
            <div style={styles.messagesSpacer} />
            {loadingMore && (
              <div style={styles.loadingRow}>
                <span style={styles.loadingSpinner}>···</span>
              </div>
            )}

            {(() => {
              const nodes: React.ReactNode[] = []
              const GROUP_GAP = 5 * 60 * 1000
              let lastDay = -1
              let lastSenderId: string | null = null
              let lastTs = 0
              for (const m of messages) {
                if (!isSameDay(lastDay, m.timestamp)) {
                  nodes.push(<DaySeparator key={`day-${m.timestamp}`} timestamp={m.timestamp} />)
                  lastDay = m.timestamp
                  lastSenderId = null
                }
                const showHeader = m.senderId !== lastSenderId || m.timestamp - lastTs > GROUP_GAP
                const member = conv?.members.find((mem) => conversationMemberId(mem) === m.senderId)
                const senderUsername = m.senderId === userId
                  ? (myUsername ?? 'Me')
                  : (member?.username ?? 'Unknown')
                const senderAvatar = m.senderId === userId
                  ? myAvatarDataUrl ?? null
                  : (member?.avatarDataUrl ?? null)
                nodes.push(
                  <MessageBubble
                    key={m.id}
                    message={m}
                    senderUsername={senderUsername}
                    senderAvatar={senderAvatar}
                    isMine={m.senderId === userId}
                    showHeader={showHeader}
                    selected={actionMessage?.id === m.id}
                    onLongPress={isMobile && m.senderId === userId && !m.system ? setActionMessage : undefined}
                    onDelete={handleDeleteMessage}
                  />
                )
                lastSenderId = m.senderId
                lastTs = m.timestamp
              }
              return nodes
            })()}
            <div ref={bottomRef} />
          </div>

          <div style={styles.composerWrap}>
            {error && <p style={styles.error}>{error}</p>}
            <form style={styles.inputRow} onSubmit={(e) => { e.preventDefault(); handleSend() }}>
              <button
                type="button"
                style={styles.attachBtn}
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                title="Attach file"
              >
                <PlusIcon />
              </button>
              <input
                ref={fileInputRef}
                id="chat-file"
                name="chatFile"
                type="file"
                style={styles.fileInput}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.currentTarget.value = ''
                  if (file) handleFileSelected(file).catch(console.error)
                }}
              />
              <input
                ref={messageInputRef}
                id="chat-message"
                name="chat-message"
                style={styles.input}
                placeholder={`Message ${otherUsername}`}
                value={input}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }}
              />
            </form>
          </div>
        </main>
      </div>
      {leaveConfirmOpen && (
        <div style={styles.modalOverlay} onMouseDown={(e) => { if (e.target === e.currentTarget) setLeaveConfirmOpen(false) }}>
          <div style={styles.confirmModal} onMouseDown={(e) => e.stopPropagation()}>
            <h2 style={styles.confirmTitle}>Are you sure you want to leave?</h2>
            <p style={styles.confirmText}>You will stop seeing this group chat in your conversations.</p>
            <div style={styles.confirmActions}>
              <button type="button" style={styles.cancelBtn} onClick={() => setLeaveConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" style={styles.confirmLeaveBtn} onClick={() => handleLeaveGroup().catch(console.error)}>
                Leave
              </button>
            </div>
          </div>
        </div>
      )}
      {isMobile && actionMessage && (
        <div style={styles.messageActionsOverlay} onClick={closeMessageActions}>
          <div
            style={{
              ...styles.messageActionsSheet,
              transform: `translateY(${messageSheetDragY}px)`,
              transition: messageSheetTouchStartRef.current === null ? 'transform 160ms ease' : 'none',
            }}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleMessageSheetTouchStart}
            onTouchMove={handleMessageSheetTouchMove}
            onTouchEnd={handleMessageSheetTouchEnd}
            onTouchCancel={handleMessageSheetTouchEnd}
          >
            <div style={styles.sheetHandle} />
            <button
              type="button"
              style={styles.messageActionDanger}
              onClick={() => deleteActionMessage().catch(console.error)}
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12l4.58-4.59Z" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z" />
    </svg>
  )
}

function VerifiedIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-label="Verified" style={{ flexShrink: 0 }}>
      <path fill="var(--success)" d="m12 2 2.7 2.3 3.5-.5.7 3.5 2.8 2.1-1.6 3.1 1.6 3.1-2.8 2.1-.7 3.5-3.5-.5L12 23l-2.7-2.3-3.5.5-.7-3.5-2.8-2.1 1.6-3.1-1.6-3.1 2.8-2.1.7-3.5 3.5.5L12 2Z" />
      <path fill="#fff" d="m10.6 14.9 5.2-5.2 1.4 1.4-6.6 6.6-3.8-3.8 1.4-1.4 2.4 2.4Z" />
    </svg>
  )
}

function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, opacity: 0.45 }}>
      <path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" />
    </svg>
  )
}

function PersonAddIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6Zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z" />
    </svg>
  )
}

function LeaveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M10 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h5v-2H5V5h5V3Zm5.6 4.4L14.2 8.8l2.2 2.2H8v2h8.4l-2.2 2.2 1.4 1.4L20.2 12l-4.6-4.6Z" />
    </svg>
  )
}

function isSameDay(ts1: number, ts2: number): boolean {
  if (ts1 === -1) return false
  const a = new Date(ts1), b = new Date(ts2)
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function DaySeparator({ timestamp }: { timestamp: number }) {
  const label = new Date(timestamp).toLocaleDateString([], {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
  return (
    <div style={daySepStyles.wrap}>
      <span style={daySepStyles.line} />
      <span style={daySepStyles.label}>{label}</span>
      <span style={daySepStyles.line} />
    </div>
  )
}

const daySepStyles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', alignItems: 'center', gap: 10, margin: '14px 2px 2px', userSelect: 'none' },
  line: { flex: 1, height: 1, background: 'var(--border)' },
  label: { color: 'var(--text-muted)', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' },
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
  layout: { display: 'flex', flexDirection: 'column', width: '100%', height: '100dvh', background: 'var(--bg)' },
  body: { flex: 1, minHeight: 0, display: 'flex' },
  mobileBody: { position: 'relative', overflow: 'hidden' },
  chat: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', height: '100%' },
  mobileChat: {
    position: 'absolute', inset: 0, zIndex: 2, width: '100%', background: 'var(--bg)',
    transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)', willChange: 'transform',
    boxShadow: '-18px 0 42px rgba(0,0,0,0.28)',
  },
  header: {
    height: 52, display: 'flex', alignItems: 'center', gap: 12, padding: '0 18px',
    borderBottom: '1px solid var(--border)', background: 'var(--surface)',
  },
  headerNameBlock: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1, background: 'none', color: 'var(--text)', textAlign: 'left', padding: 0 },
  headerNameButton: { cursor: 'pointer' },
  nameRow: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
  name: { fontWeight: 600, fontSize: 16 },
  headerStatus: { display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 12, background: 'none', padding: 0, textAlign: 'left' },
  membersWrap: { position: 'relative', width: 'fit-content' },
  membersPopup: {
    position: 'absolute',
    top: 'calc(100% + 6px)',
    left: 0,
    zIndex: 25,
    minWidth: 220,
    maxHeight: 260,
    overflowY: 'auto',
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    boxShadow: '0 10px 34px rgba(0,0,0,0.28)',
    padding: 6,
  },
  memberItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '7px 8px',
    borderRadius: 6,
  },
  memberAvatar: {
    width: 28,
    height: 28,
    borderRadius: 7,
    overflow: 'hidden',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--accent)',
    color: '#fff',
    fontSize: 11,
    fontWeight: 800,
  },
  memberAvatarImage: { width: '100%', height: '100%', objectFit: 'cover' },
  memberText: { minWidth: 0, display: 'flex', flexDirection: 'column', fontSize: 13, color: 'var(--text)', flex: 1 },
  memberTag: { color: 'var(--text-muted)', fontSize: 11 },
  verifiedBadge: {
    flexShrink: 0,
    background: 'transparent',
    color: 'var(--success)',
    border: '1px solid var(--success)',
    borderRadius: 6,
    padding: '3px 7px',
    fontSize: 11,
    fontWeight: 700,
  },
  unverifiedBadge: {
    flexShrink: 0,
    background: 'transparent',
    color: 'var(--danger)',
    border: '1px solid var(--danger)',
    borderRadius: 6,
    padding: '3px 7px',
    fontSize: 11,
    fontWeight: 700,
  },
  selfBadge: {
    flexShrink: 0,
    color: 'var(--text-muted)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    padding: '3px 7px',
    fontSize: 11,
    fontWeight: 700,
  },
  statusDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  backBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: 34, height: 34, flexShrink: 0,
    background: 'none', color: 'var(--text)', borderRadius: 8, padding: 0,
  },
  headerAvatar: {
    width: 34, height: 34, borderRadius: 8, overflow: 'hidden', background: 'var(--accent)', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flexShrink: 0,
  },
  headerAvatarImage: { width: '100%', height: '100%', objectFit: 'cover' },
  safeBtn: { background: 'transparent', color: 'var(--success)', border: '1px solid var(--success)', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 700 },
  insecureBtn: { background: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 6, padding: '5px 10px', fontSize: 12, fontWeight: 700 },
  messages: { flex: 1, overflowY: 'auto', padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: 0 },
  messagesSpacer: { flex: 1 },
  loadingRow: { display: 'flex', justifyContent: 'center', padding: '8px 0' },
  loadingSpinner: { color: 'var(--text-muted)', fontSize: 18, letterSpacing: 4 },
  composerWrap: { padding: '12px 18px 16px', background: 'var(--bg)' },
  inputRow: {
    display: 'flex', alignItems: 'center', gap: 8,
    background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: 6,
  },
  attachBtn: { width: 34, height: 34, flexShrink: 0, borderRadius: 8, background: 'var(--surface)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 },
  fileInput: { display: 'none' },
  input: { flex: 1, border: 'none', background: 'transparent', padding: '7px 8px' },
  error: { color: 'var(--danger)', fontSize: 13, margin: '0 0 8px' },
  nameEditInput: {
    background: 'var(--surface2)', border: '1px solid var(--accent)', borderRadius: 6,
    color: 'var(--text)', fontSize: 15, fontWeight: 600, padding: '2px 8px',
    width: '100%', maxWidth: 200,
  },
  addMemberBtn: {
    width: 34, height: 34, borderRadius: 8, flexShrink: 0,
    background: 'var(--surface2)', color: 'var(--text-muted)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
  },
  groupActions: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 },
  leaveGroupBtn: {
    height: 34, borderRadius: 8, flexShrink: 0,
    background: 'transparent', color: 'var(--danger)',
    border: '1px solid var(--danger)', padding: '0 10px',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
    fontSize: 12, fontWeight: 700,
  },
  addMemberPopup: {
    position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 20,
    width: 240, background: 'var(--surface2)', border: '1px solid var(--border)',
    borderRadius: 10, overflow: 'hidden', boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
  },
  addMemberInput: {
    display: 'block', width: '100%', padding: '10px 12px',
    background: 'var(--surface)', border: 'none', borderBottom: '1px solid var(--border)',
    color: 'var(--text)', fontSize: 13,
  },
  addMemberItem: {
    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 10px', background: 'none', color: 'var(--text)',
    borderBottom: '1px solid var(--border)', textAlign: 'left',
  },
  addMemberAvatar: {
    width: 28, height: 28, borderRadius: 6, flexShrink: 0, overflow: 'hidden',
    background: 'var(--accent)', color: '#fff',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: 11,
  },
  addMemberEmpty: { color: 'var(--text-muted)', fontSize: 13, padding: '10px 12px', margin: 0 },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 120,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.62)',
    padding: 20,
  },
  confirmModal: {
    width: 'min(380px, 100%)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: 18,
    boxShadow: '0 20px 70px rgba(0,0,0,0.36)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  confirmTitle: { fontSize: 17, fontWeight: 800, color: 'var(--text)' },
  confirmText: { color: 'var(--text-muted)', fontSize: 13, margin: 0 },
  confirmActions: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  cancelBtn: {
    height: 34,
    borderRadius: 8,
    padding: '0 12px',
    background: 'var(--surface2)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    fontWeight: 700,
  },
  confirmLeaveBtn: {
    height: 34,
    borderRadius: 8,
    padding: '0 14px',
    background: 'var(--danger)',
    color: '#fff',
    border: '1px solid var(--danger)',
    fontWeight: 800,
  },
  messageActionsOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 130,
    background: 'rgba(0,0,0,0.62)',
    display: 'flex',
    alignItems: 'flex-end',
  },
  messageActionsSheet: {
    width: '100%',
    background: 'var(--surface)',
    borderTop: '1px solid var(--border)',
    borderRadius: '14px 14px 0 0',
    padding: '8px 14px max(18px, env(safe-area-inset-bottom))',
    boxShadow: '0 -16px 46px rgba(0,0,0,0.35)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    touchAction: 'none',
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    background: 'var(--border)',
    alignSelf: 'center',
    margin: '2px 0 8px',
  },
  messageActionDanger: {
    width: '100%',
    minHeight: 46,
    borderRadius: 8,
    background: 'var(--surface2)',
    color: 'var(--danger)',
    border: '1px solid var(--border)',
    fontSize: 15,
    fontWeight: 800,
    textAlign: 'left',
    padding: '0 14px',
  },
  pb: { paddingBottom: 12 },
}
