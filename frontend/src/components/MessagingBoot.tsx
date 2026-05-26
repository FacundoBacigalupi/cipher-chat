import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { syncEnvelopes, EnvelopeResponse } from '../api/messagesApi'
import { connectStomp, subscribe } from '../websocket/stompClient'
import { processEnvelope } from '../websocket/envelopeProcessor'
import { updateMessageStatus, removeMessage } from '../db/messageStore'

export default function MessagingBoot() {
  const location = useLocation()
  const userId = useAuthStore((s) => s.userId)
  const accessToken = useAuthStore((s) => s.accessToken)
  const deviceId = useAuthStore((s) => s.deviceId)

  const activeConvIdRef = useRef<string | null>(null)
  useEffect(() => {
    const match = location.pathname.match(/^\/chat\/([^/]+)/)
    activeConvIdRef.current = match ? match[1] : null
  }, [location.pathname])

  useEffect(() => {
    if (!accessToken || !userId || !deviceId) return

    const handleEnvelope = async (raw: unknown) => {
      const result = await processEnvelope(raw as EnvelopeResponse)
      if (!result) return
      const { record: msg, envelopeId } = result
      window.dispatchEvent(new CustomEvent('cipher-message-stored', { detail: { ...msg, envelopeId } }))
      window.dispatchEvent(new Event('cipher-messages-updated'))
      if (msg.conversationId !== activeConvIdRef.current) {
        window.dispatchEvent(new CustomEvent('cipher-background-envelope', {
          detail: { conversationId: msg.conversationId },
        }))
      }
    }

    connectStomp(accessToken, () => {
      subscribe('/user/queue/profile-events', () => {
        window.dispatchEvent(new Event('cipher-profile-updated'))
      })
      subscribe('/user/queue/envelopes', (raw) => {
        handleEnvelope(raw).catch(console.error)
      })
      subscribe('/user/queue/read-receipts', (raw) => {
        const evt = raw as { type?: string; messageId?: string }
        if (evt.type === 'MESSAGE_READ' && evt.messageId) {
          updateMessageStatus(evt.messageId, 'read').catch(console.error)
          window.dispatchEvent(new CustomEvent('cipher-message-status-updated', {
            detail: { messageId: evt.messageId, status: 'read' },
          }))
        }
      })
      subscribe('/user/queue/message-events', (raw) => {
        const evt = raw as {
          type?: string
          messageId?: string
          conversationId?: string
          createdAt?: string
          user?: { id: string; username: string }
        }
        if (evt.type === 'MESSAGE_DELETED' && evt.messageId && evt.conversationId) {
          removeMessage(evt.messageId).catch(console.error)
          window.dispatchEvent(new CustomEvent('cipher-message-deleted', {
            detail: { messageId: evt.messageId, conversationId: evt.conversationId },
          }))
          window.dispatchEvent(new Event('cipher-messages-updated'))
        }
        if ((evt.type === 'CONVERSATION_UPDATED' || evt.type === 'CONVERSATION_MEMBER_JOINED' || evt.type === 'CONVERSATION_MEMBER_LEFT') && evt.conversationId) {
          window.dispatchEvent(new CustomEvent('cipher-conversations-updated', {
            detail: { conversationId: evt.conversationId },
          }))
        }
        if ((evt.type === 'CONVERSATION_MEMBER_JOINED' || evt.type === 'CONVERSATION_MEMBER_LEFT') && evt.conversationId && evt.user) {
          window.dispatchEvent(new CustomEvent('cipher-group-event', {
            detail: {
              type: evt.type,
              conversationId: evt.conversationId,
              user: evt.user,
              createdAt: evt.createdAt,
            },
          }))
        }
        if (evt.type === 'CONVERSATION_REMOVED' && evt.conversationId) {
          window.dispatchEvent(new CustomEvent('cipher-conversation-removed', {
            detail: { conversationId: evt.conversationId },
          }))
        }
      })
      syncEnvelopes(deviceId)
        .then((items) => items.reduce(
          (chain, env) => chain.then(() => handleEnvelope(env)),
          Promise.resolve(),
        ))
        .catch(console.error)
    })
  }, [accessToken, deviceId, userId])

  return null
}
