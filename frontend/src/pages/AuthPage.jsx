import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Music2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext.jsx'

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, loading: sessionLoading, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!sessionLoading && user) return <Navigate to="/" replace />

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const details = isRegister
        ? { name: form.name, email: form.email, phone: form.phone, password: form.password }
        : { email: form.email, password: form.password }
      const signedInUser = isRegister ? await register(details) : await login(details)
      navigate(location.state?.from || (signedInUser.role === 'admin' ? '/admin' : '/account'), { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <Link className="brand" to="/" aria-label="Sound truck home">
          <span className="brand-mark"><Music2 size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">SOUND<span>TRUCK</span><small>DJ • BAND • CELEBRATIONS</small></span>
        </Link>
        <Link className="auth-back" to="/"><ArrowLeft size={15} /> Back to site</Link>
      </div>
      <section className="auth-card" aria-labelledby="auth-title">
        <span className="eyebrow"><span /> CUSTOMER ACCOUNT</span>
        <h1 id="auth-title">{isRegister ? <>Make room<br />for <i>celebration.</i></> : <>Welcome<br /><i>back.</i></>}</h1>
        <p className="auth-intro">{isRegister ? 'Create an account for future event enquiries.' : 'Sign in to your customer account.'}</p>
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <label>Full name<input autoComplete="name" name="name" value={form.name} onChange={update} maxLength={120} required /></label>}
          <label>Email address<input autoComplete="email" name="email" type="email" value={form.email} onChange={update} maxLength={254} required /></label>
          {isRegister && <label>Phone number<input autoComplete="tel" name="phone" type="tel" value={form.phone} onChange={update} maxLength={25} required /></label>}
          <label>Password<input autoComplete={isRegister ? 'new-password' : 'current-password'} name="password" type="password" value={form.password} onChange={update} minLength={isRegister ? 12 : undefined} maxLength={72} required /></label>
          {isRegister && <p className="auth-hint">Use at least 12 characters. Passwords are stored as bcrypt hashes.</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button-primary auth-submit" disabled={submitting} type="submit">
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <ArrowUpRight size={16} />
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? 'Already have an account?' : 'New to Soundtruck?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </section>
      <p className="auth-footnote">Account access is separate from event booking. Booking requests are not available yet.</p>
    </main>
  )
}
