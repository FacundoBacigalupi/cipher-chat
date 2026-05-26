import { useRef, useState } from 'react'
import { MessageRecord } from '../db/indexedDb'

interface Props {
  message: MessageRecord
  senderUsername: string
  senderAvatar: string | null
  isMine: boolean
  showHeader: boolean
  selected?: boolean
  onLongPress?: (message: MessageRecord) => void
  onDelete?: (id: string) => void
}

export default function MessageBubble({ message, senderUsername, senderAvatar, isMine, showHeader, selected = false, onLongPress, onDelete }: Props) {
  const [hovered, setHovered] = useState(false)
  const longPressTimer = useRef<number | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const time = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const file = parseFileMessage(message.plaintext)
  const initial = senderUsername[0]?.toUpperCase() ?? '?'

  function clearLongPress() {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (!onLongPress) return
    const touch = e.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
    clearLongPress()
    longPressTimer.current = window.setTimeout(() => {
      longPressTimer.current = null
      onLongPress(message)
    }, 480)
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!touchStart.current) return
    const touch = e.touches[0]
    const dx = Math.abs(touch.clientX - touchStart.current.x)
    const dy = Math.abs(touch.clientY - touchStart.current.y)
    if (dx > 12 || dy > 12) clearLongPress()
  }

  function handleTouchEnd() {
    clearLongPress()
    touchStart.current = null
  }

  if (message.system) {
    return (
      <div style={styles.systemWrap}>
        <span style={styles.systemPill}>{message.plaintext}</span>
      </div>
    )
  }

  return (
    <div
      style={{
        ...styles.wrap,
        ...((selected || (hovered && isMine)) ? styles.wrapHighlighted : null),
        ...(onLongPress ? styles.touchActionable : null),
        marginTop: showHeader ? 11 : 0,
        paddingTop: 1,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onContextMenu={(e) => { if (onLongPress) e.preventDefault() }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <div style={styles.avatarCol}>
        {showHeader ? (
          <div style={styles.avatar}>
            {senderAvatar
              ? <img src={senderAvatar} alt="" style={styles.avatarImg} />
              : <span>{initial}</span>}
          </div>
        ) : (
          <div style={styles.avatarGap} />
        )}
      </div>
      <div style={styles.content}>
        {showHeader && (
          <div style={styles.msgHeader}>
            <span style={{ ...styles.username, color: isMine ? 'var(--accent)' : 'var(--text)' }}>
              {senderUsername}
            </span>
            <span style={styles.timestamp}>{time}</span>
          </div>
        )}
        <div style={styles.msgBody}>
          {file ? (
            <a style={styles.fileLink} href={file.dataUrl} download={file.name}>
              <span style={styles.fileName}>{file.name}</span>
              <span style={styles.fileMeta}>{formatBytes(file.size)}</span>
            </a>
          ) : (
            <span style={styles.text}>{message.plaintext}</span>
          )}
        </div>
      </div>
      {isMine && onDelete && (
        <button
          type="button"
          style={{ ...styles.deleteBtn, opacity: hovered ? 1 : 0, pointerEvents: hovered ? 'auto' : 'none' }}
          onClick={() => onDelete(message.id)}
          title="Delete message"
          aria-label="Delete message"
        >
          ×
        </button>
      )}
    </div>
  )
}

function parseFileMessage(value: string): null | { name: string; size: number; dataUrl: string } {
  try {
    const parsed = JSON.parse(value) as { kind?: string; name?: string; size?: number; dataUrl?: string }
    if (parsed.kind !== 'file' || !parsed.name || typeof parsed.size !== 'number' || !parsed.dataUrl) {
      return null
    }
    return { name: parsed.name, size: parsed.size, dataUrl: parsed.dataUrl }
  } catch {
    return null
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', gap: 12, paddingLeft: 2, paddingRight: 8, alignItems: 'flex-start' },
  wrapHighlighted: {
    background: 'rgba(106, 63, 224, 0.18)',
    borderRadius: 8,
  },
  touchActionable: {
    userSelect: 'none',
    WebkitUserSelect: 'none',
    WebkitTouchCallout: 'none',
    WebkitTapHighlightColor: 'transparent',
  },
  avatarCol: { width: 36, flexShrink: 0, display: 'flex', alignItems: 'flex-start', paddingTop: 2 },
  avatar: {
    width: 36, height: 36, borderRadius: '50%',
    background: 'var(--accent)', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: 14, overflow: 'hidden', flexShrink: 0,
  },
  avatarImg: { width: '100%', height: '100%', objectFit: 'cover' },
  avatarGap: { width: 36 },
  content: { flex: 1, minWidth: 0 },
  msgHeader: { display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 2 },
  username: { fontWeight: 600, fontSize: 14 },
  timestamp: { color: 'var(--text-muted)', fontSize: 11 },
  msgBody: { fontSize: 14, lineHeight: 1.55, color: 'var(--text)', wordBreak: 'break-word' },
  text: { whiteSpace: 'pre-wrap' },
  fileLink: {
    display: 'inline-flex', flexDirection: 'column', gap: 3,
    background: 'var(--surface2)', borderRadius: 8, padding: '8px 12px',
    textDecoration: 'none', border: '1px solid var(--border)',
    color: 'var(--text)', minWidth: 160, maxWidth: 300,
  },
  fileName: { fontSize: 14, fontWeight: 700, wordBreak: 'break-word' },
  fileMeta: { fontSize: 12, color: 'var(--text-muted)' },
  deleteBtn: {
    flexShrink: 0,
    alignSelf: 'center',
    width: 20, height: 20,
    borderRadius: 4,
    background: 'var(--surface2)',
    color: 'var(--text-muted)',
    fontSize: 18,
    lineHeight: '18px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 0,
    transition: 'opacity 120ms, color 120ms',
    cursor: 'pointer',
    border: '1px solid var(--border)',
  },
  systemWrap: {
    display: 'flex',
    justifyContent: 'center',
    padding: '8px 12px 4px',
  },
  systemPill: {
    maxWidth: 'min(420px, 92%)',
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    borderRadius: 8,
    padding: '5px 10px',
    fontSize: 12,
    textAlign: 'center',
  },
}
