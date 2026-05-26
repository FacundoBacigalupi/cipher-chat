import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import http from '../httpClient'
import {
  addGroupMember,
  conversationMemberId,
  createGroupConversation,
  leaveGroupConversation,
  updateGroupDetails,
} from '../conversationsApi'

vi.mock('../httpClient', () => ({
  default: {
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('conversationsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses userId when present for conversation members', () => {
    expect(conversationMemberId({ id: 'response-id', userId: 'user-id', username: 'alice', userTag: 'alice' }))
      .toBe('user-id')
    expect(conversationMemberId({ id: 'response-id', username: 'alice', userTag: 'alice' }))
      .toBe('response-id')
  })

  it('sends group avatar data when creating a group', async () => {
    const conversation = { conversationId: 'c1', type: 'GROUP', createdAt: 'now', members: [] }
    ;(http.post as Mock).mockResolvedValue({ data: conversation })

    await expect(createGroupConversation('Team', ['u2'], 'data:image/png;base64,aGVsbG8='))
      .resolves.toBe(conversation)

    expect(http.post).toHaveBeenCalledWith('/conversations/group', {
      name: 'Team',
      avatarDataUrl: 'data:image/png;base64,aGVsbG8=',
      memberUserIds: ['u2'],
    })
  })

  it('sends null avatar when creating a group without one', async () => {
    ;(http.post as Mock).mockResolvedValue({ data: {} })

    await createGroupConversation('Team', ['u2'])

    expect(http.post).toHaveBeenCalledWith('/conversations/group', {
      name: 'Team',
      avatarDataUrl: null,
      memberUserIds: ['u2'],
    })
  })

  it('updates group details with name and avatar', async () => {
    const conversation = { conversationId: 'c1', type: 'GROUP', createdAt: 'now', members: [] }
    ;(http.put as Mock).mockResolvedValue({ data: conversation })

    await expect(updateGroupDetails('c1', 'New name', null)).resolves.toBe(conversation)

    expect(http.put).toHaveBeenCalledWith('/conversations/c1/details', {
      name: 'New name',
      avatarDataUrl: null,
    })
  })

  it('posts member additions and leaves through the group endpoints', async () => {
    ;(http.post as Mock).mockResolvedValue({ data: {} })
    ;(http.delete as Mock).mockResolvedValue({})

    await addGroupMember('c1', 'u3')
    await leaveGroupConversation('c1')

    expect(http.post).toHaveBeenCalledWith('/conversations/c1/members', { memberUserId: 'u3' })
    expect(http.delete).toHaveBeenCalledWith('/conversations/c1/members/me')
  })
})
