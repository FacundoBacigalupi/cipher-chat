import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { getUserDevices, revokeDevice, requestDeviceVerificationCode, Device } from '../api/devicesApi'

export default function DevicesPage() {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.userId!)
  const deviceId = useAuthStore((s) => s.deviceId!)
  const [devices, setDevices] = useState<Device[]>([])

  useEffect(() => {
    getUserDevices(userId).then(setDevices).catch(console.error)
  }, [userId])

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

  return (
    <div style={styles.layout}>
      <div style={styles.header}>
        <button style={styles.back} onClick={() => navigate('/')}>←</button>
        <span style={styles.title}>Devices</span>
      </div>

      <div style={styles.list}>
        {devices.map((d) => (
          <div key={d.id} style={styles.deviceCard}>
            <div>
              <div style={styles.deviceName}>{d.name} {d.id === deviceId && <span style={styles.badge}>This device</span>}</div>
              <div style={styles.fingerprint}>{d.fingerprint.slice(0, 32)}...</div>
              <div style={styles.meta}>Added {new Date(d.createdAt).toLocaleDateString()}</div>
            </div>
            {d.id !== deviceId && (
              <button style={styles.revokeBtn} onClick={() => handleRevoke(d.id)}>Revoke</button>
            )}
          </div>
        ))}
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
  title: { flex: 1, fontWeight: 600, fontSize: 18 },
  list: { flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 },
  deviceCard: {
    background: 'var(--surface)', borderRadius: 8, padding: 16,
    border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
  },
  deviceName: { fontWeight: 600, marginBottom: 4 },
  badge: { fontSize: 11, background: 'var(--accent)', color: '#fff', borderRadius: 4, padding: '1px 6px', marginLeft: 8 },
  fingerprint: { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all' },
  meta: { fontSize: 12, color: 'var(--text-muted)', marginTop: 4 },
  revokeBtn: { background: 'none', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 6, padding: '4px 12px', flexShrink: 0 },
}
