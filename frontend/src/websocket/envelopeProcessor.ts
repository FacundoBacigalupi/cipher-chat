import { EnvelopeResponse, markDelivered } from '../api/messagesApi'
import { loadMessage, saveMessage, MessageRecord } from '../db/messageStore'
import { loadPrivateKey, loadHistoryPrivateKey } from '../db/keyStore'
import { decryptFromKey } from '../crypto/e2eBox'
import { useAuthStore } from '../store/authStore'

export interface ProcessedEnvelope {
  record: MessageRecord
  envelopeId: string
}

/** Process a real-time device envelope (encrypted for this specific device). */
export async function processEnvelope(env: EnvelopeResponse): Promise<ProcessedEnvelope | null> {
  try {
    const existing = await loadMessage(env.messageId)
    if (existing) return { record: existing, envelopeId: env.envelopeId }

    const { deviceId } = useAuthStore.getState()
    if (env.recipientDeviceId && env.recipientDeviceId !== deviceId) return null

    const myDhPriv = await loadPrivateKey('identity:dh:private')
    if (!myDhPriv) return null

    const plaintext = await decryptFromKey(
      env.ciphertext,
      env.nonce,
      env.senderDeviceDhPublicKey,
      myDhPriv,
    )

    const record: MessageRecord = {
      id: env.messageId,
      conversationId: env.conversationId,
      senderId: env.senderUserId,
      plaintext,
      timestamp: new Date(env.createdAt).getTime(),
      expiresAt: null,
      status: 'delivered',
    }
    await saveMessage(record)
    await markDelivered([env.envelopeId])
    return { record, envelopeId: env.envelopeId }
  } catch (err) {
    console.error('[CipherChat] Failed to process envelope', env.envelopeId, err)
    return null
  }
}

/** Process a history envelope (encrypted with the user's history key) for new-device restore. */
export async function processHistoryEnvelope(env: EnvelopeResponse): Promise<MessageRecord | null> {
  try {
    const existing = await loadMessage(env.messageId)
    if (existing) return existing

    const historyPriv = await loadHistoryPrivateKey()
    if (!historyPriv) return null

    const plaintext = await decryptFromKey(
      env.ciphertext,
      env.nonce,
      env.senderDeviceDhPublicKey,
      historyPriv,
    )

    const record: MessageRecord = {
      id: env.messageId,
      conversationId: env.conversationId,
      senderId: env.senderUserId,
      plaintext,
      timestamp: new Date(env.createdAt).getTime(),
      expiresAt: null,
      status: 'delivered',
    }
    await saveMessage(record)
    return record
  } catch (err) {
    console.error('[CipherChat] Failed to process history envelope', env.envelopeId, err)
    return null
  }
}
