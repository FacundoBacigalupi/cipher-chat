export const THEME_KEY = 'cipher-theme'
export type PresenceStatus = 'online' | 'busy' | 'offline'

export function initials(username: string | null): string {
  return username?.slice(0, 2).toUpperCase() || 'U'
}
