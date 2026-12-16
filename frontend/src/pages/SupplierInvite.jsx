import { ArrowRight, BadgeCheck, Building2, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Brand } from '../components/Shared'
import { useDemoState } from '../hooks/useDemoState'
import { LanguageSelect } from '../i18n/LocaleContext'
import './SupplierInvite.css'

export default function SupplierInvite() {
  const { supplierSlug } = useParams()
  const { state, error: loadError } = useDemoState(0)
  const supplier = state?.suppliers?.find(item => item.slug === supplierSlug)

  return <main className="supplier-invite-page">
    <header><Brand /><LanguageSelect /><span><ShieldCheck size={14} /> Shared demo · sample data</span></header>
    {!state && !loadError ? <section className="supplier-invite-card"><p>Loading retailer invitation…</p></section> : !supplier ? <section className="supplier-invite-card"><span className="supplier-invite-icon"><Building2 size={22} /></span><h1>Invitation unavailable</h1><p>{loadError || 'This supplier invitation link is not valid.'}</p><a href="/" className="button button-secondary">Go to OrderBridge</a></section> : <section className="supplier-invite-card">
      <span className="supplier-invite-icon"><Building2 size={22} /></span>
      <span className="eyebrow">YOUR EXISTING WHOLESALER</span>
      <h1>Connect with {supplier.profile?.shopName || supplier.name}</h1>
      <p>{supplier.profile?.address || `${supplier.location}, Mumbai`}</p>
      <div className="supplier-invite-success"><BadgeCheck size={18} /><div><b>Continue with your retailer setup</b><span>Verify a demo phone, add your shop details, then connect this wholesaler. No message is sent.</span></div></div>
      <Link to={`/onboarding?supplier=${encodeURIComponent(supplierSlug)}`} className="button button-primary">Join with phone <ArrowRight size={15} /></Link>
      <div className="supplier-invite-promise"><BadgeCheck size={15} /><span>Review and approve supplier quotes in the browser—no app install required.</span></div>
      <p className="supplier-invite-demo-note">Prototype only: the demo code is shown on screen. It does not verify a real identity, send a WhatsApp message, or place an order.</p>
    </section>}
    <footer>OrderBridge helps retailers compare quotes from wholesalers they already know.</footer>
  </main>
}
