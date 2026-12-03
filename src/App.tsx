import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Link, useSearchParams } from 'react-router-dom'
import Layout from './components/Layout'
import AppLayout from './components/AppLayout'
import Home from './pages/Home'
import { getSession, onAuthChange } from './lib/auth'
import { apiFetch } from './lib/api'
import About from './pages/About'
import Success from './pages/Success'
import Events from './pages/Events'
import Legal from './pages/Legal'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Contact from './pages/Contact'
import Plans from './pages/Plans'
import Overview from './pages/Overview'
import Transactions from './pages/Transactions'
import AddFunds from './pages/AddFunds'
import Withdraw from './pages/Withdraw'
import WithdrawPin from './pages/WithdrawPin'
import Portfolio from './pages/Portfolio'
import Settings from './pages/Settings'
import SetPin from './pages/SetPin'
import ReviewTrade from './pages/ReviewTrade'
import CoursePage from './pages/CoursePage'
import AdminLogin from './pages/AdminLogin'
import AdminLayout from './components/AdminLayout'
import AdminOverview from './pages/admin/AdminOverview'
import AdminMembers from './pages/admin/AdminMembers'
import AdminInvestments from './pages/admin/AdminInvestments'
import AdminTransactions from './pages/admin/AdminTransactions'
import AdminSubscribers from './pages/admin/AdminSubscribers'
import AdminLogs from './pages/admin/AdminLogs'
import AdminChat from './pages/AdminChat'

function HomeGate() {
  const [user, setUser] = useState(() => getSession())

  useEffect(() => {
    return onAuthChange(() => setUser(getSession()))
  }, [])

  if (user) return <Navigate to="/overview" replace />
  return <Home />
}

function ConfirmEmail() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [status, setStatus] = useState<'working' | 'ok' | 'error'>(token ? 'working' : 'error')
  const [message, setMessage] = useState(token ? '' : 'Missing confirmation token. Use the link from your confirmation email.')

  useEffect(() => {
    if (!token) return
    let cancelled = false

    async function confirm() {
      try {
        const data = await apiFetch<{ message?: string }>('/api/auth/confirm-email', {
          method: 'POST',
          auth: false,
          body: JSON.stringify({ token }),
        })
        if (cancelled) return
        setStatus('ok')
        setMessage(data.message ?? 'Email confirmed. You can now log in.')
      } catch (err) {
        if (cancelled) return
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Could not confirm your email.')
      }
    }

    void confirm()
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <section className="page section">
      <div className="container auth">
        <div className="auth__card">
          <h1 className="display">Confirm Email</h1>
          <p className={status === 'error' ? 'subscribe__status is-error' : 'subscribe__status'} role={status === 'error' ? 'alert' : 'status'}>
            {status === 'working' ? 'Confirming your email…' : message}
          </p>
          <p className="auth__hint">
            <Link to={status === 'ok' ? '/login' : '/'}>{status === 'ok' ? 'Continue to sign in' : 'Back to home'}</Link>
          </p>
        </div>
      </div>
    </section>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomeGate />} />
          <Route path="about" element={<About />} />
          <Route path="success" element={<Success />} />
          <Route path="events" element={<Events />} />
          <Route path="general-disclaimer" element={<Legal page="general-disclaimer" />} />
          <Route path="member-agreement" element={<Legal page="member-agreement" />} />
          <Route path="performance-disclosure" element={<Legal page="performance-disclosure" />} />
          <Route path="privacy-policy" element={<Legal page="privacy-policy" />} />
          <Route path="tos" element={<Legal page="tos" />} />
          <Route path="coc" element={<Legal page="coc" />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="confirm-email" element={<ConfirmEmail />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

        <Route path="admin/login" element={<AdminLogin />} />

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="members" element={<AdminMembers />} />
          <Route path="investments" element={<AdminInvestments />} />
          <Route path="transactions" element={<AdminTransactions />} />
          <Route path="inbox" element={<AdminChat />} />
          <Route path="chat" element={<AdminChat />} />
          <Route path="subscribers" element={<AdminSubscribers />} />
          <Route path="logs" element={<AdminLogs />} />
        </Route>

        <Route element={<AppLayout />}>
          <Route path="overview" element={<Overview />} />
          <Route path="course" element={<CoursePage />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="add-funds" element={<AddFunds />} />
          <Route path="withdraw" element={<Withdraw />} />
          <Route path="withdraw/pin" element={<WithdrawPin />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="plans" element={<Plans />} />
          <Route path="review" element={<ReviewTrade />} />
          <Route path="settings" element={<Settings />} />
          <Route path="settings/pin" element={<SetPin />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App