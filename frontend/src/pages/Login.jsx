import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, Eye, EyeOff, KeyRound, ShieldCheck, Store, Truck } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getDemoCredentials, useDemoAuth } from '../auth/DemoAuthContext'
import { Brand } from '../components/Shared'
import { useLocale } from '../i18n/LocaleContext'
import './Login.css'

const roleDetails = {
  buyer: { label: 'Retailer / buyer', title: 'Welcome back, buyer.', description: 'Sign in to compare your existing wholesalers and manage your orders.', icon: Store, home: '/app' },
  supplier: { label: 'Supplier / wholesaler', title: 'Welcome back, supplier.', description: 'Sign in to review quote requests, manage your catalogue, and fulfil approved orders.', icon: Truck, home: '/supplier' },
}

function safeNextPath(value, fallback) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return fallback
  return value
}

export default function Login() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const auth = useDemoAuth()
  const { t } = useLocale()
  const requestedRole = params.get('role')
  const [role, setRole] = useState(requestedRole && Object.hasOwn(roleDetails, requestedRole) ? requestedRole : 'buyer')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const details = roleDetails[role]
  const RoleIcon = details.icon
  const sample = useMemo(() => getDemoCredentials(role), [role])

  useEffect(() => {
    if (requestedRole && Object.hasOwn(roleDetails, requestedRole)) {
      setRole(requestedRole)
      setError('')
    }
  }, [requestedRole])

  function chooseRole(value) {
    setRole(value)
    setEmail('')
    setPassword('')
    setError('')
  }

  function fillDemoCredentials() {
    setEmail(sample.email)
    setPassword(sample.password)
    setError('')
  }

  function submit(event) {
    event.preventDefault()
    if (!auth.signIn(role, email, password)) {
      setError('That demo ID or password does not match. Use the sample credentials shown below.')
      return
    }
    const destination = safeNextPath(params.get('next'), details.home)
    if (role === 'supplier' && destination.startsWith('/app')) {
      navigate(details.home, { replace: true })
      return
    }
    if (role === 'buyer' && destination === '/supplier') {
      navigate(details.home, { replace: true })
      return
    }
    navigate(destination, { replace: true })
  }

  return <main className="login-page">
    <header className="login-header"><Brand /><Link to="/" className="login-home-link"><ArrowLeft size={14} /> Back to home</Link></header>
    <div className="login-layout">
      <section className="login-story">
        <span className="login-kicker"><BadgeCheck size={14} /> ORDERBRIDGE DEMO WORKSPACE</span>
        <h1>Your orders.<br /><span>Your side of the story.</span></h1>
        <p>Separate workspaces for the retailers and wholesalers who already do business together.</p>
        <div className="login-flow" aria-label="OrderBridge workflow">
          <div><span className="login-flow-icon"><Store size={15} /></span><b>Buyer</b><small>Request &amp; approve</small></div>
          <i />
          <div><span className="login-flow-icon supplier"><Truck size={15} /></span><b>Supplier</b><small>Quote &amp; fulfil</small></div>
        </div>
        <div className="login-trust"><ShieldCheck size={15} /> Demo only. No platform-processed payments, external messages, or real orders.</div>
      </section>

      <section className="login-card" aria-labelledby="login-title">
        <span className="login-role-icon"><RoleIcon size={20} /></span>
        <h2 id="login-title">{details.title}</h2>
        <p>{details.description}</p>
        <div className="login-role-switch" role="tablist" aria-label="Choose workspace">
          {Object.entries(roleDetails).map(([key, item]) => {
            const Icon = item.icon
            return <button type="button" key={key} role="tab" aria-selected={role === key} className={role === key ? 'active' : ''} onClick={() => chooseRole(key)}><Icon size={15} />{item.label}</button>
          })}
        </div>
        <form className="login-form" onSubmit={submit}>
          <label htmlFor="demo-email">Demo ID / email</label>
          <input id="demo-email" autoComplete="username" type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder={sample.email} />
          <label htmlFor="demo-password">Password</label>
          <div className="login-password-wrap"><input id="demo-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your demo password" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit" className="button button-primary login-submit">Sign in to {role === 'buyer' ? 'buyer' : 'supplier'} workspace <ArrowRight size={16} /></button>
        </form>
        <div className="demo-credential-card">
          <div className="demo-credential-title"><KeyRound size={14} /><b>Ready-to-use demo credentials</b></div>
          <div><span>Demo ID</span><code>{sample.email}</code></div>
          <div><span>Password</span><code>{sample.password}</code></div>
          <button type="button" onClick={fillDemoCredentials}>Fill {role} demo login</button>
        </div>
        <p className="login-disclaimer">These public sample credentials are for this prototype only—not secure account authentication.</p>
        {role === 'buyer' && <Link className="login-onboarding-link" to="/onboarding">{t('joinRetailer')} <ArrowRight size={14} /></Link>}
      </section>
    </div>
    <footer className="login-footer"><Brand /><span>Buyer and supplier workspaces start with empty order and stock lists.</span></footer>
  </main>
}
