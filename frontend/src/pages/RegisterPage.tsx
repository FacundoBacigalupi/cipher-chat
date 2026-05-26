import { useState, FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { register } from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import { generateIdentityKeys, deriveHistoryKeyPair } from '../crypto/keyGeneration'
import { storeIdentityKeys, storeHistoryPrivateKey } from '../db/keyStore'

export default function RegisterPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function validatePassword(): string | null {
    if (password.length < 12) return 'Password must be at least 12 characters long'
    if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter'
    if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter'
    if (!/[0-9]/.test(password)) return 'Password must include a number'
    if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a special character'

    const normalizedUsername = username.toLowerCase()
    const normalizedPassword = password.toLowerCase()
    for (let i = 0; i <= normalizedUsername.length - 4; i += 1) {
      if (normalizedPassword.includes(normalizedUsername.slice(i, i + 4))) {
        return 'Password cannot contain 4 consecutive characters from the username'
      }
    }

    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const passwordError = validatePassword()
    if (passwordError) {
      setError(passwordError)
      return
    }

    setLoading(true)
    try {
      const [identity, historyKeys] = await Promise.all([
        generateIdentityKeys(),
        deriveHistoryKeyPair(password, email),
      ])

      const resp = await register({
        username,
        email,
        password,
        deviceName: navigator.userAgent.slice(0, 60),
        deviceType: 'WEB',
        identitySigningPublicKey: identity.signingPublicKey,
        identityDhPublicKey: identity.dhPublicKey,
        fingerprint: identity.fingerprint,
        historyDhPublicKey: historyKeys.publicKey,
      })

      await storeIdentityKeys(identity.signingPrivateKey, identity.dhPrivateKey)
      await storeHistoryPrivateKey(historyKeys.privateKey)

      setAuth(resp)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>Create account</h1>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input
            id="register-username"
            name="username"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required minLength={3}
          />
          <input
            id="register-email"
            name="email"
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required autoComplete="email"
          />
          <div style={styles.passwordWrap}>
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Password (12+ chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required minLength={12}
              autoComplete="new-password"
              style={{ paddingRight: 40 }}
            />
            <button type="button" style={styles.eyeBtn} onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {error && <p style={styles.error}>{error}</p>}
          <p style={styles.note}>
            Keys are generated on your device. Private keys are stored locally and never sent to the server.
          </p>
          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? 'Generating keys & registering...' : 'Register'}
          </button>
        </form>
        <p style={styles.link}>
          Already have an account? <Link to="/login">Sign in</Link>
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
    width: 380, display: 'flex', flexDirection: 'column', gap: 16,
    border: '1px solid var(--border)',
  },
  title: { fontSize: 22, fontWeight: 700, textAlign: 'center' },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  passwordWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  eyeBtn: {
    position: 'absolute', right: 10, background: 'none',
    color: 'var(--text-muted)', padding: 2, display: 'flex', alignItems: 'center',
  },
  error: { color: 'var(--danger)', fontSize: 13 },
  note: { color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.4 },
  btn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px 0', fontWeight: 600, cursor: 'pointer',
  },
  link: { textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 },
}
