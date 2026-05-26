import { useState, useRef, FormEvent } from 'react'
import { getAllPrivateKeys, restorePrivateKeys } from '../db/keyStore'
import { exportKeys, importKeys } from '../crypto/keyBackup'

interface Props {
  onClose: () => void
}

export default function ExportKeysModal({ onClose }: Props) {
  const [passphrase, setPassphrase] = useState('')
  const [showPassphrase, setShowPassphrase] = useState(false)
  const [mode, setMode] = useState<'export' | 'import'>('export')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleExport(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setStatus(null)
    try {
      const keys = await getAllPrivateKeys()
      const payload = await exportKeys(keys, passphrase)
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'cipherchat-keys-backup.json'
      a.click()
      URL.revokeObjectURL(url)
      setStatus('Keys exported successfully.')
    } catch (err) {
      setStatus(`Export failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setLoading(false)
    }
  }

  async function handleImport(e: FormEvent) {
    e.preventDefault()
    if (!importFile) { setStatus('Select a backup file first.'); return }
    setLoading(true)
    setStatus(null)
    try {
      const text = await importFile.text()
      const payload = JSON.parse(text)
      const keys = await importKeys(payload, passphrase)
      await restorePrivateKeys(keys)
      setStatus('Keys imported successfully. Reload the app to use them.')
    } catch (err) {
      setStatus(`Import failed: ${err instanceof Error ? err.message : err}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <span style={styles.title}>{mode === 'export' ? 'Export' : 'Import'} Private Keys</span>
          <button style={styles.close} onClick={onClose}>✕</button>
        </div>

        <div style={styles.tabs}>
          <button style={{ ...styles.tab, ...(mode === 'export' ? styles.activeTab : {}) }} onClick={() => setMode('export')}>Export</button>
          <button style={{ ...styles.tab, ...(mode === 'import' ? styles.activeTab : {}) }} onClick={() => setMode('import')}>Import</button>
        </div>

        <form onSubmit={mode === 'export' ? handleExport : handleImport} style={styles.form}>
          {mode === 'import' && (
            <div style={styles.fileRow}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  e.currentTarget.value = ''
                  setImportFile(f)
                  setStatus(null)
                }}
              />
              <button
                type="button"
                style={styles.fileBtn}
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderIcon /> Choose file
              </button>
              <span style={styles.fileName}>
                {importFile ? importFile.name : 'No file selected'}
              </span>
            </div>
          )}
          <div style={styles.passwordWrap}>
            <input
              id="backup-passphrase"
              name="backupPassphrase"
              type={showPassphrase ? 'text' : 'password'}
              placeholder="Backup passphrase"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              required
              autoComplete="new-password"
              style={{ paddingRight: 40 }}
            />
            <button type="button" style={styles.eyeBtn} onClick={() => setShowPassphrase((v) => !v)} tabIndex={-1}>
              <EyeIcon open={showPassphrase} />
            </button>
          </div>
          <p style={styles.warn}>
            {mode === 'export'
              ? 'Keep this file and passphrase secure. Anyone with both can access your messages.'
              : 'Importing will overwrite existing keys on this device.'}
          </p>
          {status && <p style={status.includes('failed') ? styles.error : styles.success}>{status}</p>}
          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? 'Working...' : mode === 'export' ? 'Download backup' : 'Restore keys'}
          </button>
        </form>
      </div>
    </div>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5ZM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5Zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7ZM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27ZM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2Zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01Z" />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="currentColor" d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2Z" />
    </svg>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
  },
  modal: {
    background: 'var(--surface)', borderRadius: 12, padding: 24, width: 400,
    border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 16,
  },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: 700, fontSize: 17 },
  close: { background: 'none', color: 'var(--text-muted)', fontSize: 18, padding: '2px 6px' },
  tabs: { display: 'flex', gap: 0, borderBottom: '1px solid var(--border)' },
  tab: { flex: 1, background: 'none', color: 'var(--text-muted)', padding: '8px 0', fontSize: 14, borderBottom: '2px solid transparent' },
  activeTab: { color: 'var(--accent)', borderBottom: '2px solid var(--accent)' },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  passwordWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  eyeBtn: {
    position: 'absolute', right: 10, background: 'none',
    color: 'var(--text-muted)', padding: 2, display: 'flex', alignItems: 'center',
  },
  fileRow: { display: 'flex', alignItems: 'center', gap: 10 },
  fileBtn: {
    display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
    background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8,
    color: 'var(--text)', fontSize: 13, fontWeight: 600, padding: '8px 14px',
  },
  fileName: { fontSize: 13, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  warn: { fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 },
  error: { color: 'var(--danger)', fontSize: 13 },
  success: { color: 'var(--success)', fontSize: 13 },
  btn: {
    background: 'var(--accent)', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px 0', fontWeight: 600,
  },
}
