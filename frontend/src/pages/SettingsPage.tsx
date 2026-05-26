import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function SettingsPage() {
  const navigate = useNavigate()
  const username = useAuthStore((s) => s.username)
  const logout = useAuthStore((s) => s.logout)

  return (
    <div style={styles.layout}>
      <div style={styles.header}>
        <button style={styles.back} onClick={() => navigate('/')}>←</button>
        <span style={styles.title}>Settings</span>
      </div>

      <div style={styles.body}>
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Account</h2>
          <div style={styles.row}>
            <span style={styles.label}>Username</span>
            <span>{username}</span>
          </div>
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Security</h2>
          <button style={styles.actionBtn} onClick={() => navigate('/devices')}>
            Manage devices
          </button>
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Session</h2>
          <button
            style={{ ...styles.actionBtn, color: 'var(--danger)', borderColor: 'var(--danger)' }}
            onClick={() => logout().then(() => navigate('/login', { replace: true }))}
          >
            Sign out
          </button>
        </section>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: { display: 'flex', flexDirection: 'column', height: '100dvh', background: 'var(--bg)' },
  header: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
    borderBottom: '1px solid var(--border)', background: 'var(--surface)',
  },
  back: { background: 'none', color: 'var(--text)', fontSize: 20, padding: '2px 8px', borderRadius: 6 },
  title: { fontWeight: 600, fontSize: 18 },
  body: { flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 24 },
  section: { display: 'flex', flexDirection: 'column', gap: 10 },
  sectionTitle: { fontSize: 13, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  row: { display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' },
  label: { color: 'var(--text-muted)' },
  actionBtn: {
    background: 'none', color: 'var(--text)', border: '1px solid var(--border)',
    borderRadius: 8, padding: '10px 16px', textAlign: 'left', fontSize: 14,
  },
}
