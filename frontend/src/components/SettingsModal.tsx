import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { getUserDevices, revokeDevice, requestDeviceVerificationCode, Device } from '../api/devicesApi'
import { updateMyProfile, updateMyStatus, changePassword } from '../api/usersApi'
import { initials, PresenceStatus } from '../utils/profilePrefs'

interface Props {
  avatarDataUrl: string | null
  theme: 'dark' | 'light'
  initialTab?: 'account' | 'application' | 'security'
  onAvatarChange: (avatarDataUrl: string | null) => void | Promise<void>
  onThemeChange: (theme: 'dark' | 'light') => void
  onClose: () => void
}

export default function SettingsModal({ avatarDataUrl, theme, initialTab = 'account', onAvatarChange, onThemeChange, onClose }: Props) {
  const navigate = useNavigate()
  const username = useAuthStore((s) => s.username)
  const userTag = useAuthStore((s) => s.userTag)
  const userId = useAuthStore((s) => s.userId!)
  const deviceId = useAuthStore((s) => s.deviceId!)
  const logout = useAuthStore((s) => s.logout)
  const presenceStatus = useAuthStore((s) => s.presenceStatus)
  const setPresenceStatus = useAuthStore((s) => s.setPresenceStatus)
  const setProfile = useAuthStore((s) => s.setProfile)
  const [tab, setTab] = useState<'account' | 'application' | 'security'>(initialTab)
  const [statusOpen, setStatusOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwStatus, setPwStatus] = useState<string | null>(null)
  const [pwLoading, setPwLoading] = useState(false)
  const [nameInput, setNameInput] = useState(username ?? '')
  const [tagInput, setTagInput] = useState(userTag ?? '')
  const [profileStatus, setProfileStatus] = useState<string | null>(null)
  const [devices, setDevices] = useState<Device[]>([])
  const [avatarHover, setAvatarHover] = useState(false)
  const [avatarError, setAvatarError] = useState<string | null>(null)

  useEffect(() => {
    if (tab === 'security') {
      getUserDevices(userId).then(setDevices).catch(console.error)
    }
  }, [tab, userId])

  useEffect(() => {
    setNameInput(username ?? '')
    setTagInput(userTag ?? '')
  }, [username, userTag])

  async function handleProfileSave() {
    setProfileStatus(null)
    try {
      const user = await updateMyProfile(nameInput, tagInput)
      setProfile(user.username, user.userTag)
      setProfileStatus('Profile saved')
      window.dispatchEvent(new Event('cipher-profile-updated'))
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setNameInput(username ?? '')
      setTagInput(userTag ?? '')
      setProfileStatus(msg ?? 'Profile could not be saved')
    }
  }

  async function handlePasswordChange() {
    setPwStatus(null)
    if (newPw !== confirmPw) { setPwStatus('Passwords do not match'); return }
    if (newPw.length < 12) { setPwStatus('New password must be at least 12 characters'); return }
    setPwLoading(true)
    try {
      await changePassword(currentPw, newPw)
      setCurrentPw(''); setNewPw(''); setConfirmPw('')
      setPwOpen(false)
      setPwStatus(null)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setPwStatus(msg ?? 'Password could not be changed')
    } finally {
      setPwLoading(false)
    }
  }

  async function handleStatusChange(status: PresenceStatus) {
    try {
      await updateMyStatus(status)
      setPresenceStatus(status)
    } catch (err) {
      console.error('[SettingsModal] status update failed', err)
    }
  }

  async function handleSignOut() {
    try {
      const devices = await getUserDevices(userId)
      if (devices.length <= 1) {
        await updateMyStatus('offline').catch(() => {})
      }
    } catch { /* best-effort */ }
    await logout()
    navigate('/login', { replace: true })
  }

  function handleProfileKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    handleProfileSave().catch(console.error)
  }

  async function handleRevoke(id: string) {
    if (!confirm('Revoke this device? It will no longer be able to receive messages.')) return
    const codeResp = await requestDeviceVerificationCode()
    const code = prompt(
      `Enter the verification code sent to your email.${codeResp.devCode ? `\n\nDev code: ${codeResp.devCode}` : ''}`,
    )
    if (!code?.trim()) return
    await revokeDevice(id, code.trim())
    setDevices((prev) => prev.filter((d) => d.id !== id))
  }

  async function handleAvatarFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setAvatarError('Choose an image file.')
      return
    }

    try {
      const resized = await resizeAvatar(file)
      await onAvatarChange(resized)
      setAvatarError(null)
    } catch (err) {
      console.error(err)
      setAvatarError('Avatar could not be saved.')
    }
  }

  return (
    <div style={styles.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div style={styles.modal} onMouseDown={(e) => e.stopPropagation()}>
        <div style={styles.header}>
          <span style={styles.title}>Settings</span>
          <button style={styles.closeBtn} onClick={onClose} title="Close">×</button>
        </div>

        <div style={styles.tabs}>
          <button style={{ ...styles.tab, ...(tab === 'account' ? styles.activeTab : null) }} onClick={() => setTab('account')}>
            Account
          </button>
          <button style={{ ...styles.tab, ...(tab === 'application' ? styles.activeTab : null) }} onClick={() => setTab('application')}>
            Application
          </button>
          <button style={{ ...styles.tab, ...(tab === 'security' ? styles.activeTab : null) }} onClick={() => setTab('security')}>
            Security
          </button>
        </div>

        {tab === 'account' && (
          <div style={styles.body}>
            <section style={styles.section}>
              <div style={styles.profileRow}>
                <button
                  type="button"
                  style={styles.avatarPreview}
                  onClick={() => document.getElementById('avatar-upload')?.click()}
                  onMouseEnter={() => setAvatarHover(true)}
                  onMouseLeave={() => setAvatarHover(false)}
                  title="Change avatar"
                >
                  {avatarDataUrl ? <img src={avatarDataUrl} alt="" style={styles.avatarImage} /> : initials(username)}
                  {avatarHover && (
                    <span style={styles.avatarOverlay}><PencilIcon /></span>
                  )}
                  {avatarDataUrl && (
                    <span
                      style={styles.avatarRemove}
                      onClick={(e) => { e.stopPropagation(); Promise.resolve(onAvatarChange(null)).catch(console.error) }}
                      title="Remove avatar"
                    >×</span>
                  )}
                </button>
                <input
                  id="avatar-upload" name="avatarUpload" type="file" accept="image/*"
                  style={styles.hiddenFile}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.currentTarget.value = ''
                    if (file) handleAvatarFile(file).catch(console.error)
                  }}
                />
                <div style={styles.profileMeta}>
                  <span style={styles.label}>Username</span>
                  <strong>{username}</strong>
                  <span style={styles.tagText}>@{userTag}</span>
                  {avatarError && <span style={styles.errorText}>{avatarError}</span>}
                </div>
                {/* Status — circle + name, popup on click */}
                <div style={styles.statusWrap}>
                  <button style={styles.statusPill} onClick={() => setStatusOpen((o) => !o)}>
                    <span style={{ ...styles.statusDot, background: statusColor(presenceStatus) }} />
                    {statusLabel(presenceStatus)}
                  </button>
                  {statusOpen && (
                    <div style={styles.statusMenu}>
                      {(['online', 'busy', 'offline'] as PresenceStatus[]).map((s) => (
                        <button
                          key={s}
                          style={styles.statusOption}
                          onClick={() => { handleStatusChange(s).catch(console.error); setStatusOpen(false) }}
                        >
                          <span style={{ ...styles.statusDot, background: statusColor(s) }} />
                          {statusLabel(s)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section style={styles.section}>
              <label style={styles.fieldLabel}>
                Display name
                <input id="settings-username" name="username" value={nameInput} maxLength={50}
                  onChange={(e) => setNameInput(e.target.value)} onKeyDown={handleProfileKeyDown} />
              </label>
              <label style={styles.fieldLabel}>
                Tag
                <input id="settings-user-tag" name="userTag" value={tagInput} maxLength={50}
                  onChange={(e) => setTagInput(e.target.value.replace(/^@/, ''))} onKeyDown={handleProfileKeyDown} />
              </label>
              {profileStatus && (
                <span style={profileStatus === 'Profile saved' ? styles.successText : styles.errorText}>{profileStatus}</span>
              )}
            </section>

            <section style={styles.section}>
              <button
                style={styles.actionBtn}
                onClick={() => { setPwOpen((o) => !o); setPwStatus(null) }}
              >
                {pwOpen ? 'Cancel' : 'Change password'}
              </button>
              {pwOpen && (
                <div style={styles.pwForm}>
                  <label style={styles.fieldLabel}>
                    Current password
                    <input
                      type="password" value={currentPw} autoComplete="current-password"
                      onChange={(e) => setCurrentPw(e.target.value)}
                    />
                  </label>
                  <label style={styles.fieldLabel}>
                    New password
                    <input
                      type="password" value={newPw} autoComplete="new-password"
                      placeholder="12+ chars, uppercase, number, symbol"
                      onChange={(e) => setNewPw(e.target.value)}
                    />
                  </label>
                  <label style={styles.fieldLabel}>
                    Confirm new password
                    <input
                      type="password" value={confirmPw} autoComplete="new-password"
                      onChange={(e) => setConfirmPw(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handlePasswordChange().catch(console.error) }}
                    />
                  </label>
                  {pwStatus && <span style={styles.errorText}>{pwStatus}</span>}
                  <button
                    style={{ ...styles.actionBtn, background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' }}
                    onClick={() => handlePasswordChange().catch(console.error)}
                    disabled={pwLoading || !currentPw || !newPw || !confirmPw}
                  >
                    {pwLoading ? 'Saving…' : 'Save new password'}
                  </button>
                </div>
              )}
            </section>

            <button
              style={{ ...styles.actionBtn, color: 'var(--danger)', borderColor: 'var(--danger)' }}
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        )}

        {tab === 'application' && (
          <div style={styles.body}>
            <section style={styles.section}>
              <span style={styles.label}>Theme</span>
              <div style={styles.segmented}>
                <button style={{ ...styles.segment, ...(theme === 'dark' ? styles.segmentActive : null) }} onClick={() => onThemeChange('dark')}>
                  Dark
                </button>
                <button style={{ ...styles.segment, ...(theme === 'light' ? styles.segmentActive : null) }} onClick={() => onThemeChange('light')}>
                  Light
                </button>
              </div>
            </section>
          </div>
        )}

        {tab === 'security' && (
          <div style={styles.body}>
            <div style={styles.devicesHeader}>
              <span style={styles.label}>Devices</span>
            </div>
            <div style={styles.devicesList}>
              {devices.map((device) => (
                <div key={device.id} style={styles.deviceCard}>
                  <div style={styles.deviceInfo}>
                    <div style={styles.deviceName}>
                      {device.name}
                      {device.id === deviceId && <span style={styles.badge}>This device</span>}
                    </div>
                    <div style={styles.fingerprint}>{device.fingerprint.slice(0, 32)}...</div>
                    <div style={styles.meta}>Added {new Date(device.createdAt).toLocaleDateString()}</div>
                  </div>
                  {device.id !== deviceId && (
                    <button style={styles.revokeBtn} onClick={() => handleRevoke(device.id)}>Revoke</button>
                  )}
                </div>
              ))}
              {devices.length === 0 && <p style={styles.empty}>No devices found.</p>}
            </div>
          </div>
        )}
      </div>

    </div>
  )
}

function PencilIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="m4 16.8-.8 4 4-.8L18.7 8.5l-3.2-3.2L4 16.8Zm16.1-10.9a1.6 1.6 0 0 0 0-2.3l-.7-.7a1.6 1.6 0 0 0-2.3 0l-.9.9 3.2 3.2.7-1.1Z" />
    </svg>
  )
}

function statusColor(s: PresenceStatus): string {
  if (s === 'online') return '#22c55e'
  if (s === 'busy') return '#ef4444'
  return '#8a91a3'
}

function statusLabel(s: PresenceStatus): string {
  if (s === 'busy') return 'Busy'
  if (s === 'offline') return 'Offline'
  return 'Online'
}

function resizeAvatar(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file)

  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const size = 192
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas is not available'))
        return
      }

      const sourceSize = Math.min(image.naturalWidth, image.naturalHeight)
      const sx = (image.naturalWidth - sourceSize) / 2
      const sy = (image.naturalHeight - sourceSize) / 2
      ctx.drawImage(image, sx, sy, sourceSize, sourceSize, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Avatar image could not be loaded'))
    }
    image.src = objectUrl
  })
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 100,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.62)',
    padding: 20,
  },
  modal: {
    width: 'min(520px, 100%)',
    maxHeight: '86dvh',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    boxShadow: '0 20px 80px rgba(0,0,0,0.35)',
  },
  header: {
    height: 54,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    borderBottom: '1px solid var(--border)',
  },
  title: { fontWeight: 800, fontSize: 17 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    background: 'var(--surface2)',
    color: 'var(--text-muted)',
    fontWeight: 800,
    fontSize: 18,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
  },
  tabs: {
    display: 'flex',
    borderBottom: '1px solid var(--border)',
    padding: '0 12px',
  },
  tab: {
    background: 'none',
    color: 'var(--text-muted)',
    padding: '12px 14px',
    borderBottom: '2px solid transparent',
    fontWeight: 700,
  },
  activeTab: { color: 'var(--accent)', borderBottom: '2px solid var(--accent)' },
  body: {
    overflowY: 'auto',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  section: { display: 'flex', flexDirection: 'column', gap: 12 },
  profileRow: { display: 'flex', alignItems: 'center', gap: 12 },
  avatarPreview: {
    width: 58,
    height: 58,
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--accent)',
    color: '#fff',
    fontWeight: 900,
    position: 'relative',
    padding: 0,
    flexShrink: 0,
  },
  avatarImage: { width: '100%', height: '100%', objectFit: 'cover' },
  avatarOverlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.48)',
    color: '#fff',
  },
  avatarRemove: {
    position: 'absolute',
    right: -1,
    top: -1,
    width: 20,
    height: 20,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    fontSize: 12,
    fontWeight: 900,
  },
  hiddenFile: { display: 'none' },
  profileMeta: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 },
  statusWrap: { position: 'relative', marginLeft: 'auto', flexShrink: 0 },
  statusPill: {
    display: 'flex', alignItems: 'center', gap: 6,
    background: 'var(--surface2)', border: '1px solid var(--border)',
    borderRadius: 20, padding: '5px 10px',
    color: 'var(--text)', fontSize: 13, fontWeight: 600,
  },
  statusDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  statusMenu: {
    position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 20,
    minWidth: 128, background: 'var(--surface2)',
    border: '1px solid var(--border)', borderRadius: 8,
    padding: 4, boxShadow: '0 12px 40px rgba(0,0,0,0.28)',
  },
  statusOption: {
    width: '100%', display: 'flex', alignItems: 'center', gap: 8,
    background: 'none', color: 'var(--text)',
    padding: '7px 8px', borderRadius: 6, textAlign: 'left',
  },
  label: { color: 'var(--text-muted)', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' },
  tagText: { color: 'var(--text-muted)', fontSize: 12 },
  errorText: { color: 'var(--danger)', fontSize: 12 },
  successText: { color: 'var(--success)', fontSize: 12 },
  fieldLabel: { display: 'flex', flexDirection: 'column', gap: 6, color: 'var(--text-muted)', fontSize: 12 },
  segmented: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    border: '1px solid var(--border)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  segment: { background: 'none', color: 'var(--text-muted)', padding: '9px 0', fontWeight: 700 },
  segmentActive: { background: 'var(--accent)', color: '#fff' },
  pwForm: {
    display: 'flex', flexDirection: 'column', gap: 10,
    padding: '12px 0 4px',
  },
  actionBtn: {
    background: 'none',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '9px 12px',
    textAlign: 'center',
    fontWeight: 700,
  },
  devicesHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  devicesList: { display: 'flex', flexDirection: 'column', gap: 10 },
  deviceCard: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    border: '1px solid var(--border)',
    background: 'var(--surface2)',
    borderRadius: 8,
    padding: 12,
  },
  deviceInfo: { minWidth: 0 },
  deviceName: { fontWeight: 700, marginBottom: 4 },
  badge: { fontSize: 11, background: 'var(--accent)', color: '#fff', borderRadius: 4, padding: '1px 6px', marginLeft: 8 },
  fingerprint: { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all' },
  meta: { fontSize: 12, color: 'var(--text-muted)', marginTop: 4 },
  revokeBtn: { background: 'none', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 6, padding: '4px 10px' },
  empty: { color: 'var(--text-muted)', fontSize: 13 },
}
