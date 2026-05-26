import http from './httpClient'
import { PresenceStatus } from '../utils/profilePrefs'

export interface Conversation {
  conversationId: string
  type: 'DIRECT' | 'GROUP'
  createdAt: string
  name?: string | null
  avatarDataUrl?: string | null
  members: {
    id: string
    userId?: string
    username: string
    userTag: string
    avatarDataUrl?: string | null
    presenceStatus?: PresenceStatus
  }[]
}

export function conversationMemberId(member: Conversation['members'][number]): string {
  return member.userId ?? member.id
}

export async function createDirectConversation(recipientUserId: string): Promise<Conversation> {
  const res = await http.post<Conversation>('/conversations/direct', { otherUserId: recipientUserId })
  return res.data
}

export async function listConversations(): Promise<Conversation[]> {
  const res = await http.get<Conversation[]>('/conversations')
  return res.data
}

export async function getConversation(conversationId: string): Promise<Conversation> {
  const res = await http.get<Conversation>(`/conversations/${conversationId}`)
  return res.data
}

export async function createGroupConversation(name: string, memberUserIds: string[], avatarDataUrl?: string | null): Promise<Conversation> {
  const res = await http.post<Conversation>('/conversations/group', { name, avatarDataUrl: avatarDataUrl ?? null, memberUserIds })
  return res.data
}

export async function updateGroupDetails(conversationId: string, name?: string | null, avatarDataUrl?: string | null): Promise<Conversation> {
  const res = await http.put<Conversation>(`/conversations/${conversationId}/details`, { name, avatarDataUrl })
  return res.data
}

export async function addGroupMember(conversationId: string, memberUserId: string): Promise<Conversation> {
  const res = await http.post<Conversation>(`/conversations/${conversationId}/members`, { memberUserId })
  return res.data
}

export async function leaveGroupConversation(conversationId: string): Promise<void> {
  await http.delete(`/conversations/${conversationId}/members/me`)
}
