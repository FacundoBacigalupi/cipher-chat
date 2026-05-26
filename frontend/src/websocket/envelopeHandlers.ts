import { subscribe } from './stompClient'
import { EnvelopeResponse } from '../api/messagesApi'
import { processEnvelope } from './envelopeProcessor'

export function subscribeToEnvelopes(
  userId: string,
  _deviceId: string,
  onMessage: (msg: { conversationId: string; senderId: string; plaintext: string; messageId: string; timestamp: number }) => void,
): void {
  subscribe(`/user/${userId}/queue/envelopes`, async (raw) => {
    const result = await processEnvelope(raw as EnvelopeResponse)
    if (result) {
      const { record: msg } = result
      onMessage({
        conversationId: msg.conversationId,
        senderId: msg.senderId,
        plaintext: msg.plaintext,
        messageId: msg.id,
        timestamp: msg.timestamp,
      })
    }
  })
}
