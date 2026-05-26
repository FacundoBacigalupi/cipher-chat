import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import http from '../httpClient'
import {
  deleteMessage,
  getHistoryEnvelopes,
  getMemberKeys,
  getMessageHistory,
  markDelivered,
  markRead,
  sendMessage,
  syncEnvelopes,
} from '../messagesApi'

vi.mock('../httpClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('messagesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sends messages with the active device header', async () => {
    const response = { messageId: 'm1', envelopes: [] }
    const payload = {
      clientMessageId: 'client-1',
      messageType: 'TEXT',
      deviceEnvelopes: [],
      historyEnvelopes: [],
    }
    ;(http.post as Mock).mockResolvedValue({ data: response })

    await expect(sendMessage('c1', 'd1', payload)).resolves.toBe(response)

    expect(http.post).toHaveBeenCalledWith('/conversations/c1/messages', payload, {
      headers: { 'X-Device-Id': 'd1' },
    })
  })

  it('loads message history and history envelopes with pagination params', async () => {
    ;(http.get as Mock).mockResolvedValueOnce({ data: ['message'] })
    ;(http.get as Mock).mockResolvedValueOnce({ data: ['envelope'] })

    await expect(getMessageHistory('c1', '2026-05-26T00:00:00Z', 25)).resolves.toEqual(['message'])
    await expect(getHistoryEnvelopes('c1', '2026-05-26T00:00:00Z', 75)).resolves.toEqual(['envelope'])

    expect(http.get).toHaveBeenNthCalledWith(1, '/conversations/c1/messages', {
      params: { before: '2026-05-26T00:00:00Z', limit: 25 },
    })
    expect(http.get).toHaveBeenNthCalledWith(2, '/conversations/c1/history-envelopes', {
      params: { after: '2026-05-26T00:00:00Z', limit: 75 },
    })
  })

  it('loads member keys and sync envelopes', async () => {
    ;(http.get as Mock).mockResolvedValueOnce({ data: { devices: [], historyKeys: [] } })
    ;(http.get as Mock).mockResolvedValueOnce({ data: [] })

    await getMemberKeys('c1')
    await syncEnvelopes('d1')

    expect(http.get).toHaveBeenNthCalledWith(1, '/conversations/c1/member-keys')
    expect(http.get).toHaveBeenNthCalledWith(2, '/sync/envelopes', { params: { deviceId: 'd1' } })
  })

  it('marks delivery per envelope and batches reads', async () => {
    ;(http.post as Mock).mockResolvedValue({})

    await markDelivered(['e1', 'e2'])
    await markRead(['e1', 'e2'])

    expect(http.post).toHaveBeenCalledWith('/message-envelopes/e1/delivered')
    expect(http.post).toHaveBeenCalledWith('/message-envelopes/e2/delivered')
    expect(http.post).toHaveBeenCalledWith('/message-envelopes/batch-read', { envelopeIds: ['e1', 'e2'] })
  })

  it('does not send an empty batch-read request', async () => {
    await markRead([])

    expect(http.post).not.toHaveBeenCalled()
  })

  it('deletes messages through the conversation scoped endpoint', async () => {
    ;(http.delete as Mock).mockResolvedValue({})

    await deleteMessage('c1', 'm1')

    expect(http.delete).toHaveBeenCalledWith('/conversations/c1/messages/m1')
  })
})
