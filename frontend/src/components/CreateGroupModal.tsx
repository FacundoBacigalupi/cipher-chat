import { FormEvent, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchUsers, UserPublicProfile } from '../api/usersApi'
import { createGroupConversation } from '../api/conversationsApi'
import { useAuthStore } from '../store/authStore'
import { initials } from '../utils/profilePrefs'

function resizeImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const size = 192
      const canvas = document.createElement('canvas')
      canvas.width = size; canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Canvas unavailable')); return }
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')) }
    img.src = url
  })
}

interface Props {
  onClose: () => void
}

export default function CreateGroupModal({ onClose }: Props) {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId)
  const [groupName, setGroupName] = useState('')
  const [groupAvatar, setGroupAvatar] = useState<string | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserPublicProfile[]>([])
  const [selected, setSelected] = useState<UserPublicProfile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (searchRef.current) clearTimeout(searchRef.current)
    if (query.trim().length < 2) { setResults([]); return }
    searchRef.current = setTimeout(() => {
      searchUsers(query.trim())
        .then((users) => setResults(
          users.filter((u) => u.id !== userId && !selected.some((s) => s.id === u.id))
        ))
        .catch(console.error)
    }, 250)
    return () => { if (searchRef.current) clearTimeout(searchRef.current) }
  }, [query, userId, selected])

  function addMember(user: UserPublicProfile) {
    setSelected((prev) => prev.some((s) => s.id === user.id) ? prev : [...prev, user])
    setQuery('')
    setResults([])
  }

  function removeMember(id: string) {
    setSelected((prev) => prev.filter((s) => s.id !== id))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!groupName.trim()) { setError('Group name is required'); return }
    if (selected.length === 0) { setError('Add at least one member'); return }
    setLoading(true)
    try {
      const conv = await createGroupConversation(groupName.trim(), selected.map((s) => s.id), groupAvatar)
      onClose()
      navigate(`/chat/${conv.conversationId}`, { state: { fromConversations: true } })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Could not create group')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.overlay} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div style={styles.modal} onMouseDown={(e) => e.stopPropagation()}>
        <div style={styles.header}>
          <span style={styles.title}>New Group</span>
          <button style={styles.closeBtn} onClick={onClose}>×</button>
        </div>

        <form style={styles.body} onSubmit={handleSubmit}>
          <div style={styles.avatarRow}>
            <button
              type="button"
              style={styles.avatarBtn}
              onClick={() => avatarInputRef.current?.click()}
              title="Set group image"
            >
              {groupAvatar
                ? <img src={groupAvatar} alt="" style={styles.avatarImg2} />
                : <span style={styles.avatarPlaceholder}><CameraIcon /></span>}
            </button>
            {groupAvatar && (
              <button type="button" style={styles.avatarRemove} onClick={() => setGroupAvatar(null)}>
                Remove image
              </button>
            )}
            <input
              ref={avatarInputRef}
              type="file" accept="image/*" style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.currentTarget.value = ''
                if (!file) return
                if (!file.type.startsWith('image/')) return
                setGroupAvatar(await resizeImage(file).catch(() => null) ?? null)
              }}
            />
          </div>

          <label style={styles.fieldLabel}>
            Group name
            <input
              autoFocus
              value={groupName}
              maxLength={100}
              placeholder="e.g. Project Alpha"
              onChange={(e) => setGroupName(e.target.value)}
            />
          </label>

          <div style={styles.fieldLabel}>
            <span>Add members</span>
            <div style={styles.searchWrap}>
              <input
                value={query}
                placeholder="Search by username or tag"
                onChange={(e) => setQuery(e.target.value)}
              />
              {results.length > 0 && (
                <div style={styles.dropdown}>
                  {results.map((u) => (
                    <button key={u.id} type="button" style={styles.dropdownItem} onClick={() => addMember(u)}>
                      <span style={styles.avatar}>
                        {u.avatarDataUrl
                          ? <img src={u.avatarDataUrl} alt="" style={styles.avatarImg} />
                          : initials(u.username)}
                      </span>
                      <span style={styles.userText}>
                        <span>{u.username}</span>
                        <span style={styles.tag}>@{u.userTag}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {selected.length > 0 && (
            <div style={styles.chips}>
              {selected.map((u) => (
                <span key={u.id} style={styles.chip}>
                  {u.username}
                  <button type="button" style={styles.chipRemove} onClick={() => removeMember(u.id)}>×</button>
                </span>
              ))}
            </div>
          )}

          {error && <p style={styles.error}>{error}</p>}

          <button
            type="submit"
            style={styles.createBtn}
            disabled={loading || !groupName.trim() || selected.length === 0}
          >
            {loading ? 'Creating…' : `Create group · ${selected.length + 1} members`}
          </button>
        </form>
      </div>
    </div>
  )
}

function CameraIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm7-13h-2.17l-1.24-1.35A2 2 0 0 0 14.12 1H9.88a2 2 0 0 0-1.47.65L7.17 2.5H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2Z" />
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 100,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(0,0,0,0.62)', padding: 20,
  },
  modal: {
    width: 'min(460px, 100%)', maxHeight: '80dvh',
    display: 'flex', flexDirection: 'column',
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 8, boxShadow: '0 20px 80px rgba(0,0,0,0.35)',
  },
  header: {
    height: 52, display: 'flex', alignItems: 'center',
    justifyContent: 'space-between', padding: '0 16px',
    borderBottom: '1px solid var(--border)',
  },
  title: { fontWeight: 800, fontSize: 17 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 6,
    background: 'var(--surface2)', color: 'var(--text-muted)',
    fontWeight: 800, fontSize: 18,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    lineHeight: 1,
  },
  body: {
    padding: 16, display: 'flex', flexDirection: 'column',
    gap: 14, overflowY: 'auto',
  },
  fieldLabel: {
    display: 'flex', flexDirection: 'column', gap: 6,
    color: 'var(--text-muted)', fontSize: 12,
    textTransform: 'uppercase', letterSpacing: '0.04em',
  },
  searchWrap: { position: 'relative' },
  dropdown: {
    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10,
    background: 'var(--surface2)', border: '1px solid var(--border)',
    borderRadius: 8, overflow: 'hidden', marginTop: 4,
    boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  },
  dropdownItem: {
    width: '100%', display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 10px', background: 'none', color: 'var(--text)',
    borderBottom: '1px solid var(--border)', textAlign: 'left',
  },
  avatarRow: { display: 'flex', alignItems: 'center', gap: 12 },
  avatarBtn: {
    width: 72, height: 72, borderRadius: '50%', flexShrink: 0,
    background: 'var(--surface2)', border: '2px dashed var(--border)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: 'var(--text-muted)', overflow: 'hidden', padding: 0,
  },
  avatarImg2: { width: '100%', height: '100%', objectFit: 'cover' },
  avatarPlaceholder: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 },
  avatarRemove: { background: 'none', color: 'var(--danger)', fontSize: 12, padding: '4px 0' },
  avatar: {
    width: 28, height: 28, borderRadius: 6,
    background: 'var(--accent)', color: '#fff',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: 11, flexShrink: 0, overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%', objectFit: 'cover' },
  userText: { display: 'flex', flexDirection: 'column', gap: 1, fontSize: 13 },
  tag: { color: 'var(--text-muted)', fontSize: 11 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  chip: {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    background: 'var(--accent)', color: '#fff',
    borderRadius: 20, padding: '4px 10px', fontSize: 13, fontWeight: 600,
  },
  chipRemove: {
    background: 'none', color: 'rgba(255,255,255,0.75)',
    fontWeight: 900, fontSize: 16, padding: '0 2px', lineHeight: 1,
  },
  error: { color: 'var(--danger)', fontSize: 13 },
  createBtn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px 0', fontWeight: 700, fontSize: 15,
    cursor: 'pointer', opacity: 1,
  },
}
