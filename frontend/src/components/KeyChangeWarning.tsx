import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadContact } from '../db/contactStore'

interface Props {
  userId: string
}

export default function KeyChangeWarning({ userId }: Props) {
  const navigate = useNavigate()
  const [changed, setChanged] = useState(false)

  useEffect(() => {
    loadContact(userId).then((c) => {
      setChanged(c !== null && !c.verified && c.keyChangedAt !== null)
    }).catch(console.error)
  }, [userId])

  if (!changed) return null

  return (
    <div style={styles.banner}>
      <span style={styles.icon}>⚠</span>
      <span style={styles.text}>
        This contact's security key has changed. Please verify their identity before continuing.
      </span>
      <button style={styles.btn} onClick={() => navigate(`/verify/${userId}`)}>
        Verify now
      </button>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  banner: {
    display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px',
    background: '#3d2500', borderBottom: '1px solid #7a4500',
  },
  icon: { fontSize: 16, flexShrink: 0 },
  text: { flex: 1, fontSize: 13, color: '#ffb347', lineHeight: 1.4 },
  btn: {
    background: '#7a4500', color: '#ffb347', border: '1px solid #7a4500',
    borderRadius: 6, padding: '4px 12px', fontSize: 12, flexShrink: 0,
  },
}
