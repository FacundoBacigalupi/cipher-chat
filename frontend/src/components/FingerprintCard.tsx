interface Props {
  safetyNumber: string
  fingerprint: string
}

export default function FingerprintCard({ safetyNumber, fingerprint }: Props) {
  return (
    <div style={styles.card}>
      <p style={styles.label}>Safety number</p>
      <p style={styles.number}>{safetyNumber}</p>
      <p style={styles.label2}>Raw fingerprint</p>
      <p style={styles.fp}>{fingerprint}</p>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10,
    padding: 20, width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 8,
  },
  label: { fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' },
  number: {
    fontFamily: 'var(--mono)', fontSize: 18, fontWeight: 700,
    letterSpacing: '0.08em', color: 'var(--accent)', lineHeight: 1.8,
  },
  label2: { fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 8 },
  fp: {
    fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--text-muted)',
    wordBreak: 'break-all', lineHeight: 1.6,
  },
}
