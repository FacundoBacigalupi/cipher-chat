import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { refresh as apiRefresh, logout as apiLogout, AuthResponse } from '../api/authApi'
import { configureHttpClient } from '../api/httpClient'
import { PresenceStatus } from '../utils/profilePrefs'

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  username: string | null
  userTag: string | null
  avatarDataUrl: string | null
  presenceStatus: PresenceStatus
  preferredStatus: PresenceStatus
  deviceId: string | null
  deviceFingerprint: string | null
  setAuth: (resp: AuthResponse) => void
  setProfile: (username: string, userTag: string) => void
  setAvatar: (avatarDataUrl: string | null) => void
  setPresenceStatus: (presenceStatus: PresenceStatus) => void
  setDeviceId: (deviceId: string, fingerprint: string) => void
  clearAuth: () => void
  tryRefresh: () => Promise<string | null>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      userId: null,
      username: null,
      userTag: null,
      avatarDataUrl: null,
      presenceStatus: 'online',
      preferredStatus: 'online',
      deviceId: null,
      deviceFingerprint: null,

      setAuth(resp: AuthResponse) {
        const currentFingerprint = get().deviceFingerprint
        // For login responses (device=null), prefer re-matching our already-known device
        // by fingerprint so a returning device isn't accidentally assigned another device's ID.
        let selectedDevice = resp.device ?? null
        if (!selectedDevice && resp.registeredDevices && currentFingerprint) {
          selectedDevice = resp.registeredDevices.find((d) => d.fingerprint === currentFingerprint) ?? null
        }
        const isLoginDeviceSelection = !resp.device && Boolean(resp.registeredDevices)
        const deviceId = selectedDevice?.id ?? (isLoginDeviceSelection ? null : get().deviceId)
        const deviceFingerprint = selectedDevice?.fingerprint ?? get().deviceFingerprint
        set({
          accessToken: resp.accessToken,
          refreshToken: resp.refreshToken,
          userId: resp.user.id,
          username: resp.user.username,
          userTag: resp.user.userTag,
          avatarDataUrl: resp.user.avatarDataUrl ?? null,
          presenceStatus: resp.user.presenceStatus ?? 'online',
          deviceId,
          deviceFingerprint,
        })
      },

      setProfile(username: string, userTag: string) {
        set({ username, userTag })
      },

      setAvatar(avatarDataUrl: string | null) {
        set({ avatarDataUrl })
      },

      setPresenceStatus(presenceStatus: PresenceStatus) {
        set({ presenceStatus, preferredStatus: presenceStatus })
      },

      setDeviceId(deviceId: string, fingerprint: string) {
        set({ deviceId, deviceFingerprint: fingerprint })
      },

      clearAuth() {
        set({
          accessToken: null,
          refreshToken: null,
          userId: null,
          username: null,
          userTag: null,
          avatarDataUrl: null,
          presenceStatus: 'online',
          // preferredStatus intentionally not reset — survives sign-out so login can restore it
          deviceId: null,
        })
      },

      async tryRefresh(): Promise<string | null> {
        const { refreshToken } = get()
        if (!refreshToken) return null
        try {
          const resp = await apiRefresh(refreshToken)
          get().setAuth(resp)
          return resp.accessToken
        } catch {
          get().clearAuth()
          return null
        }
      },

      async logout(): Promise<void> {
        const { refreshToken } = get()
        if (refreshToken) {
          try { await apiLogout(refreshToken) } catch { /* best-effort */ }
        }
        get().clearAuth()
      },
    }),
    {
      name: 'cipher-auth',
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        userId: s.userId,
        username: s.username,
        userTag: s.userTag,
        avatarDataUrl: s.avatarDataUrl,
        presenceStatus: s.presenceStatus,
        preferredStatus: s.preferredStatus,
        deviceId: s.deviceId,
        deviceFingerprint: s.deviceFingerprint,
      }),
    },
  ),
)

// Wire up HTTP client to use the store's token and refresh logic
configureHttpClient(
  () => useAuthStore.getState().accessToken,
  () => useAuthStore.getState().tryRefresh(),
)
