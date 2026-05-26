import http from './httpClient'

export interface DeviceEnvelopePayload {
  recipientDeviceId: string
  ciphertext: string
  nonce: string
}

export interface HistoryEnvelopePayload {
  recipientUserId: string
  ciphertext: string
  nonce: string
}

export interface SendMessagePayload {
  clientMessageId: string
  messageType: string
  deviceEnvelopes: DeviceEnvelopePayload[]
  historyEnvelopes: HistoryEnvelopePayload[]
}

export interface MessageResponse {
  messageId: string
  conversationId: string
  senderUserId: string
  senderDeviceId: string
  messageType: string
  createdAt: string
  expiresAt: string | null
  envelopes: EnvelopeResponse[]
}

export interface EnvelopeResponse {
  envelopeId: string
  messageId: string
  conversationId: string
  senderUserId: string
  senderDeviceId: string
  senderDeviceDhPublicKey: string
  recipientUserId: string
  recipientDeviceId: string | null
  protocolVersion: number
  sessionId: string
  header: Record<string, unknown>
  nonce: string
  ciphertext: string
  algorithm: string
  createdAt: string
  isHistory: boolean
}

export interface DeviceKeyInfo {
  deviceId: string
  userId: string
  dhPublicKey: string
}

export interface UserHistoryKeyInfo {
  userId: string
  historyDhPublicKey: string | null
}

export interface MemberKeysResponse {
  devices: DeviceKeyInfo[]
  historyKeys: UserHistoryKeyInfo[]
}

export async function sendMessage(
  conversationId: string,
  deviceId: string,
  payload: SendMessagePayload,
): Promise<MessageResponse> {
  const res = await http.post<MessageResponse>(
    `/conversations/${conversationId}/messages`,
    payload,
    { headers: { 'X-Device-Id': deviceId } },
  )
  return res.data
}

export async function getMessageHistory(
  conversationId: string,
  before?: string,
  limit = 50,
): Promise<MessageResponse[]> {
  const res = await http.get<MessageResponse[]>(
    `/conversations/${conversationId}/messages`,
    { params: { before, limit } },
  )
  return res.data
}

export async function getHistoryEnvelopes(
  conversationId: string,
  after?: string,
  limit = 200,
): Promise<EnvelopeResponse[]> {
  const res = await http.get<EnvelopeResponse[]>(
    `/conversations/${conversationId}/history-envelopes`,
    { params: { after, limit } },
  )
  return res.data
}

export async function getMemberKeys(conversationId: string): Promise<MemberKeysResponse> {
  const res = await http.get<MemberKeysResponse>(`/conversations/${conversationId}/member-keys`)
  return res.data
}

export async function syncEnvelopes(deviceId: string): Promise<EnvelopeResponse[]> {
  const res = await http.get<EnvelopeResponse[]>(`/sync/envelopes`, { params: { deviceId } })
  return res.data
}

export async function markDelivered(envelopeIds: string[]): Promise<void> {
  await Promise.all(envelopeIds.map((id) => http.post(`/message-envelopes/${id}/delivered`)))
}

export async function markRead(envelopeIds: string[]): Promise<void> {
  if (envelopeIds.length === 0) return
  await http.post('/message-envelopes/batch-read', { envelopeIds })
}

export async function deleteMessage(conversationId: string, messageId: string): Promise<void> {
  await http.delete(`/conversations/${conversationId}/messages/${messageId}`)
}
