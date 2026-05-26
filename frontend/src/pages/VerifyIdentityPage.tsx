import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { getUserDevices } from '../api/devicesApi'
import { getUser } from '../api/usersApi'
import { getVerification, verifyUser } from '../api/verificationsApi'
import { computeSafetyNumber } from '../crypto/fingerprint'
import { markContactVerified, saveContact } from '../db/contactStore'
import FingerprintCard from '../components/FingerprintCard'

export default function VerifyIdentityPage() {
  const { userId: targetUserId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const myFingerprint = useAuthStore((s) => s.deviceFingerprint)
  const [username, setUsername] = useState('')
  const [safetyNumber, setSafetyNumber] = useState('')
  const [remoteFingerprint, setRemoteFingerprint] = useState('')
  const [verified, setVerified] = useState(false)

  useEffect(() => {
    if (!targetUserId) return
    Promise.all([
      getUser(targetUserId),
      getUserDevices(targetUserId),
      getVerification(targetUserId),
    ]).then(([user, devices, verification]) => {
      setUsername(user.username)
      setVerified(verification.verified)
      const fp = devices[0]?.fingerprint
      if (fp && myFingerprint) {
        setRemoteFingerprint(fp)
        computeSafetyNumber(myFingerprint, fp).then(setSafetyNumber).catch(console.error)
      }
    }).catch(console.error)
  }, [targetUserId, myFingerprint])

  async function handleVerify() {
    if (!targetUserId || !remoteFingerprint) return
    await verifyUser(targetUserId, remoteFingerprint)
    await saveContact({
      userId: targetUserId,
      username,
      fingerprint: remoteFingerprint,
      verified: true,
      keyChangedAt: null,
    })
    await markContactVerified(targetUserId)
    setVerified(true)
    window.dispatchEvent(new Event('cipher-contact-updated'))
  }

  return (
    <div style={styles.layout}>
      <div style={styles.header}>
        <button style={styles.back} onClick={() => navigate(-1)}>←</button>
        <span style={styles.title}>Verify {username}</span>
      </div>
      <div style={styles.body}>
        <p style={styles.desc}>
          Call {username} or use another trusted channel. Both of you should open Verify for each other and compare this safety number. If every group matches, mark this identity as verified.
        </p>
        <p style={styles.note}>
          Verification confirms the identity fingerprint you trust. Messages are still encrypted even before verification.
        </p>
        {safetyNumber && <FingerprintCard safetyNumber={safetyNumber} fingerprint={remoteFingerprint} />}
        {!safetyNumber && (
          <p style={styles.desc}>This browser does not have an active device fingerprint yet. Sign in from the device you registered with.</p>
        )}
        <p style={verified ? styles.ok : styles.insecure}>
          {verified ? 'Identity verified' : 'Identity unverified'}
        </p>
        <button style={verified ? styles.safeBtn : styles.verifyBtn} onClick={handleVerify}>
          {verified ? 'Update verification' : 'Mark as verified'}
        </button>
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
  body: { flex: 1, padding: 24, display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center' },
  desc: { color: 'var(--text-muted)', textAlign: 'center', maxWidth: 400, lineHeight: 1.6 },
  note: {
    color: 'var(--text-muted)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '10px 12px',
    textAlign: 'center',
    maxWidth: 420,
    fontSize: 13,
  },
  ok: { color: 'var(--success)', fontWeight: 600, fontSize: 15 },
  insecure: { color: 'var(--danger)', fontWeight: 600, fontSize: 15 },
  safeBtn: {
    background: 'transparent', color: 'var(--success)', border: '1px solid var(--success)',
    borderRadius: 8, padding: '10px 28px', fontWeight: 600, fontSize: 15,
  },
  verifyBtn: {
    background: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)',
    borderRadius: 8, padding: '10px 28px', fontWeight: 600, fontSize: 15,
  },
}
