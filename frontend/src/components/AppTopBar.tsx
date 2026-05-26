import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import SettingsModal from './SettingsModal'
import CreateGroupModal from './CreateGroupModal'
import { getUser, updateMyAvatar } from '../api/usersApi'
import { THEME_KEY } from '../utils/profilePrefs'

export default function AppTopBar() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)
  const avatarDataUrl = useAuthStore((s) => s.avatarDataUrl)
  const setProfile = useAuthStore((s) => s.setProfile)
  const setAvatar = useAuthStore((s) => s.setAvatar)
  const setPresenceStatus = useAuthStore((s) => s.setPresenceStatus)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'account' | 'security'>('account')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (
    localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
  ))

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (!userId) return
    getUser(userId)
      .then((user) => {
        setProfile(user.username, user.userTag)
        setAvatar(user.avatarDataUrl ?? null)
        setPresenceStatus(user.presenceStatus ?? 'online')
      })
      .catch(console.error)
  }, [setAvatar, setPresenceStatus, setProfile, userId])

  useEffect(() => {
    const refresh = () => {
      if (!userId) return
      getUser(userId).then((user) => setAvatar(user.avatarDataUrl ?? null)).catch(console.error)
    }
    window.addEventListener('cipher-profile-updated', refresh)
    return () => window.removeEventListener('cipher-profile-updated', refresh)
  }, [setAvatar, userId])

  useEffect(() => {
    const openAccount = () => {
      setSettingsTab('account')
      setSettingsOpen(true)
    }
    window.addEventListener('cipher-open-profile-settings', openAccount)
    return () => window.removeEventListener('cipher-open-profile-settings', openAccount)
  }, [])

  async function updateAvatar(value: string | null) {
    const user = await updateMyAvatar(value)
    setAvatar(user.avatarDataUrl ?? null)
    window.dispatchEvent(new Event('cipher-profile-updated'))
  }

  return (
    <header style={styles.topbar}>
      <button style={styles.brand} onClick={() => navigate('/')}>
        <LockIcon />
        CipherChat
      </button>
      <div style={styles.account}>
        <button style={styles.iconBtn} onClick={() => setGroupModalOpen(true)} title="New group">
          <GroupIcon />
        </button>
        <button style={styles.iconBtn} onClick={() => { setSettingsTab('account'); setSettingsOpen(true) }} title="Settings">
          <SettingsIcon />
        </button>
      </div>
      {groupModalOpen && <CreateGroupModal onClose={() => setGroupModalOpen(false)} />}
      {settingsOpen && (
        <SettingsModal
          avatarDataUrl={avatarDataUrl}
          theme={theme}
          initialTab={settingsTab}
          onAvatarChange={updateAvatar}
          onThemeChange={setTheme}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </header>
  )
}

function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="currentColor" d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2Zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2Zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2Z" />
    </svg>
  )
}

function GroupIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13Zm8 0c-.29 0-.62.02-.97.05C16.19 13.89 17 15.02 17 16.5V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2-1.5-2-3.5-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2h-4l-.4 2.5A7.7 7.7 0 0 0 7 6L4.6 5l-2 3.5 2 1.5c-.1.5-.1 1-.1 1.5s0 1 .1 1.5l-2 1.5 2 3.5 2.4-1a7.7 7.7 0 0 0 2.6 1.5L10 22h4l.4-2.5A7.7 7.7 0 0 0 17 18l2.4 1 2-3.5-2-1.5ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z"
      />
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  topbar: {
    height: 52,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 14px',
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
  },
  brand: {
    background: 'none',
    color: 'var(--accent)',
    fontSize: 18,
    fontWeight: 900,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  account: { display: 'flex', alignItems: 'center', gap: 10 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface2)',
    color: 'var(--text-muted)',
  },
}
