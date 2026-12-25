import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { FileText, LoaderCircle } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const isLoading = useAuthStore((state) => state.isLoading)
  const register = useAuthStore((state) => state.register)
  const navigate = useNavigate()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }
    try {
      await register(username.trim(), email.trim(), password)
      toast.success('Account created. Sign in to continue.')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to create account.')
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" to="/" aria-label="Brain-wrought home"><span><FileText size={22} /></span><strong>Brain-wrought</strong></Link>
        <p className="auth-eyebrow">A CALM PLACE FOR YOUR DOCUMENTS</p>
        <h1>Create your account</h1>
        <p className="auth-description">Keep your documents and conversations organized in one workspace.</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="register-username">Username</label>
          <input id="register-username" name="username" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
          <label htmlFor="register-email">Email</label>
          <input id="register-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="register-password">Password</label>
          <input id="register-password" name="password" type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          <label htmlFor="register-confirm-password">Confirm password</label>
          <input id="register-confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
          <button className="auth-submit" type="submit" disabled={isLoading}>{isLoading ? <LoaderCircle className="spin" size={17} /> : null} Create account</button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  )
}