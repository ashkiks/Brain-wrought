import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { FileText, LoaderCircle } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const isLoading = useAuthStore((state) => state.isLoading)
  const login = useAuthStore((state) => state.login)
  const navigate = useNavigate()
  const location = useLocation()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await login(username.trim(), password)
      toast.success('Welcome back.')
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to sign in.')
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" to="/" aria-label="Brain-wrought home"><span><FileText size={22} /></span><strong>Brain-wrought</strong></Link>
        <p className="auth-eyebrow">YOUR DOCUMENT WORKSPACE</p>
        <h1>Welcome back</h1>
        <p className="auth-description">Sign in to continue working with your documents.</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="login-username">Username</label>
          <input id="login-username" name="username" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
          <label htmlFor="login-password">Password</label>
          <input id="login-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="auth-submit" type="submit" disabled={isLoading}>{isLoading ? <LoaderCircle className="spin" size={17} /> : null} Sign in</button>
        </form>
        <p className="auth-switch">New to Brain-wrought? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  )
}