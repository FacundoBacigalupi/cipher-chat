import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ChatListPage from './pages/ChatListPage'
import ChatPage from './pages/ChatPage'
import VerifyIdentityPage from './pages/VerifyIdentityPage'
import MessagingBoot from './components/MessagingBoot'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.accessToken)
  const deviceId = useAuthStore((s) => s.deviceId)
  return token && deviceId ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.accessToken)
  const deviceId = useAuthStore((s) => s.deviceId)
  return token && deviceId ? <Navigate to="/" replace /> : <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <MessagingBoot />
      <Routes>
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path="/" element={<RequireAuth><ChatListPage /></RequireAuth>} />
        <Route path="/chat/:conversationId" element={<RequireAuth><ChatPage /></RequireAuth>} />
        <Route path="/verify/:userId" element={<RequireAuth><VerifyIdentityPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
