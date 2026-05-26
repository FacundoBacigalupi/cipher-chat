import http from './httpClient'
import { PresenceStatus } from '../utils/profilePrefs'

export interface UserPublicProfile {
  id: string
  username: string
  userTag: string
  avatarDataUrl?: string | null
  presenceStatus?: PresenceStatus
}

export async function searchUsers(query: string): Promise<UserPublicProfile[]> {
  const res = await http.get<UserPublicProfile[]>('/users/search', { params: { query } })
  return res.data
}

export async function getUser(userId: string): Promise<UserPublicProfile> {
  const res = await http.get<UserPublicProfile>(`/users/${userId}`)
  return res.data
}

export async function updateMyAvatar(avatarDataUrl: string | null): Promise<UserPublicProfile> {
  const res = await http.put<UserPublicProfile>('/users/me/avatar', { avatarDataUrl })
  return res.data
}

export async function updateMyProfile(username: string, userTag: string): Promise<UserPublicProfile> {
  const res = await http.put<UserPublicProfile>('/users/me/profile', { username, userTag })
  return res.data
}

export async function updateMyStatus(presenceStatus: PresenceStatus): Promise<UserPublicProfile> {
  const res = await http.put<UserPublicProfile>('/users/me/status', { presenceStatus })
  return res.data
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await http.put('/users/me/password', { currentPassword, newPassword })
}
