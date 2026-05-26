import { useState, FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { login, addDevice, requestDeviceVerificationCode } from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import { updateMyStatus } from '../api/usersApi'
import { generateIdentityKeys, deriveHistoryKeyPair } from '../crypto/keyGeneration'
import { storeIdentityKeys, storeHistoryPrivateKey, loadPrivateKey } from '../db/keyStore'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const setPresenceStatus = useAuthStore((s) => s.setPresenceStatus)
  const setDeviceId = useAuthStore((s) => s.setDeviceId)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [deviceVerificationRequired, setDeviceVerificationRequired] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationHint, setVerificationHint] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingLabel, setLoadingLabel] = useState('Signing in...')

  async function registerThisDevice(code: string) {
    setLoadingLabel('Generating encryption keys for this device...')
    const identity = await generateIdentityKeys()

    setLoadingLabel('Registering device...')
    const device = await addDevice({
      deviceName: navigator.userAgent.slice(0, 60),
      deviceType: 'WEB',
      identitySigningPublicKey: identity.signingPublicKey,
      identityDhPublicKey: identity.dhPublicKey,
      fingerprint: identity.fingerprint,
      verificationCode: code,
    })

    await storeIdentityKeys(identity.signingPrivateKey, identity.dhPrivateKey)
    const historyKeys = await deriveHistoryKeyPair(password, email)
    await storeHistoryPrivateKey(historyKeys.privateKey)
    setDeviceId(device.id, device.fingerprint)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (deviceVerificationRequired) {
        if (!verificationCode.trim()) {
          setError('Enter the verification code from your email')
          return
        }
        await registerThisDevice(verificationCode.trim())
        navigate('/', { replace: true })
        return
      }

      setLoadingLabel('Signing in...')
      const resp = await login(email, password)
      setAuth(resp)

      // Restore preferred presence status
      const preferred = useAuthStore.getState().preferredStatus
      const serverStatus = resp.user.presenceStatus ?? 'online'
      if (preferred !== serverStatus) {
        setPresenceStatus(preferred)
        updateMyStatus(preferred).catch(console.error)
      }

      // Check if this browser/device already has encryption keys in IndexedDB.
      // If not, this is a new device — generate fresh keys and register it so
      // the user can send and receive encrypted messages from this device.
      const existingKey = await loadPrivateKey('identity:dh:private')
      if (!existingKey || !useAuthStore.getState().deviceId) {
        setLoadingLabel('Sending verification code...')
        const codeResp = await requestDeviceVerificationCode()
        setVerificationHint(codeResp.devCode ? `Dev code: ${codeResp.devCode}` : null)
        setDeviceVerificationRequired(true)
        setLoadingLabel('Registering device...')
        return
      }

      // Ensure history key is always available in IndexedDB for this device
      const historyKeys = await deriveHistoryKeyPair(password, email)
      await storeHistoryPrivateKey(historyKeys.privateKey)

      navigate('/', { replace: true })
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string; error?: string } | string } })?.response?.data
      const msg = typeof data === 'string' ? data : data?.message ?? data?.error
      setError(msg ?? 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>CipherChat</h1>
        <p style={styles.subtitle}>End-to-end encrypted messaging</p>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input
            id="login-email"
            name="email"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            disabled={deviceVerificationRequired || loading}
          />
          <div style={styles.passwordWrap}>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{ paddingRight: 40 }}
              disabled={deviceVerificationRequired || loading}
            />
            <button type="button" style={styles.eyeBtn} onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {deviceVerificationRequired && (
            <>
              <p style={styles.note}>This browser is a new device. Enter the 6-digit code sent to your email.</p>
              {verificationHint && <p style={styles.devCode}>{verificationHint}</p>}
              <input
                id="device-verification-code"
                name="deviceVerificationCode"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="Verification code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                required
                autoComplete="one-time-code"
                disabled={loading}
              />
            </>
          )}
          {error && <p style={styles.error}>{error}</p>}
          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? loadingLabel : deviceVerificationRequired ? 'Verify device' : 'Sign in'}
          </button>
        </form>
        <p style={styles.link}>
          No account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5ZM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7ZM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27ZM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2Zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01Z" />
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    height: '100dvh', background: 'var(--bg)',
  },
  card: {
    background: 'var(--surface)', borderRadius: 12, padding: 40,
    width: 360, display: 'flex', flexDirection: 'column', gap: 16,
    border: '1px solid var(--border)',
  },
  title: { fontSize: 24, fontWeight: 700, color: 'var(--accent)', textAlign: 'center' },
  subtitle: { color: 'var(--text-muted)', textAlign: 'center', fontSize: 13, marginTop: -8 },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  passwordWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  eyeBtn: {
    position: 'absolute', right: 10, background: 'none',
    color: 'var(--text-muted)', padding: 2, display: 'flex', alignItems: 'center',
  },
  error: { color: 'var(--danger)', fontSize: 13 },
  note: { color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.4, margin: 0 },
  devCode: {
    color: 'var(--accent)',
    background: 'var(--surface2)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '8px 10px',
    fontSize: 13,
    fontWeight: 700,
    margin: 0,
  },
  btn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px 0', fontWeight: 600,
    cursor: 'pointer', marginTop: 4,
  },
  link: { textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 },
}
