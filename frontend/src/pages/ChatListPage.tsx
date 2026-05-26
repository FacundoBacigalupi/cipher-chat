import ConversationsSidebar from '../components/ConversationsSidebar'
import AppTopBar from '../components/AppTopBar'
import useIsMobile from '../hooks/useIsMobile'

export default function ChatListPage() {
  const isMobile = useIsMobile()

  return (
    <div style={styles.layout}>
      <AppTopBar />
      <div style={styles.body}>
        <ConversationsSidebar variant={isMobile ? 'full' : 'static'} />
        {!isMobile && (
          <main style={styles.main}>
            <div style={styles.emptyState}>
              <h1 style={styles.title}>CipherChat</h1>
              <p style={styles.subtitle}>Select a conversation or search for a user.</p>
            </div>
          </main>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  layout: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: '100dvh',
    background: 'var(--bg)',
  },
  body: { flex: 1, minHeight: 0, display: 'flex' },
  main: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    color: 'var(--text-muted)',
  },
  title: { color: 'var(--text)', fontSize: 24, fontWeight: 800 },
  subtitle: { fontSize: 14 },
}
