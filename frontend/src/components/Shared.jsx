import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowRight, Boxes, ChartNoAxesCombined, ClipboardList, Home, LogOut, Menu, MessageCircle, PackagePlus, Settings, Store, Truck, X } from 'lucide-react'
import { useState } from 'react'
import { useDemoAuth } from '../auth/DemoAuthContext'
import NotificationBell from './NotificationBell'
import ResetDemoButton from './ResetDemoButton'
import { LanguageSelect, useLocale } from '../i18n/LocaleContext'

const links = [
  { to: '/app', label: 'Dashboard', key: 'dashboard', icon: Home, end: true },
  { to: '/app/new-order', label: 'New order', key: 'newOrder', icon: PackagePlus },
  { to: '/app/suppliers', label: 'My suppliers', key: 'suppliers', icon: Store },
  { to: '/app/messages', label: 'Messages', key: 'messages', icon: MessageCircle },
  { to: '/app/orders', label: 'Orders', key: 'orders', icon: ClipboardList },
  { to: '/app/settings', label: 'Settings', key: 'settings', icon: Settings },
  { to: '/app/platform', label: 'Platform', key: 'platform', icon: Boxes },
]

export function Brand({ light = false }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} aria-label="OrderBridge AI home"><span className="brand-mark"><ChartNoAxesCombined size={19} strokeWidth={2.5} /></span><span>orderbridge<span className="brand-ai">.ai</span></span></Link>
}

export function AppLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { role, signOut } = useDemoAuth()
  const { t } = useLocale()
  const supplierAccount = role === 'supplier'
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand"><Brand /></div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, key, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `side-link ${isActive || (!end && to === '/app/orders' && location.pathname.includes('/rfq')) ? 'active' : ''}`}><Icon size={18} /><span>{t(key)}</span></NavLink>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><Boxes size={17} /></div><strong>Need a hand?</strong><p>We’re here to help you get started.</p><button className="text-button">Visit help centre <ArrowRight size={14} /></button></div>
          <div className="profile-row"><div className={`avatar ${supplierAccount ? 'avatar-saffron' : 'avatar-navy'}`}>{supplierAccount ? 'S' : 'R'}</div><div><strong>{supplierAccount ? 'Supplier' : 'Retailer'}</strong><small>{supplierAccount ? 'Supplier account' : 'Buyer account'}</small></div><button type="button" aria-label={t('signOut')} title={t('signOut')} onClick={signOut} className="icon-button"><LogOut size={16} /></button></div>
        </div>
      </aside>
      {menuOpen && <button className="mobile-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <div className="app-main">
        <header className="app-topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
          <div className="crumb">{t('workspace')} <span>/</span> <b>{t(links.find(link => link.to === location.pathname)?.key || (location.pathname.includes('rfq') ? 'Quote comparison' : location.pathname.includes('approve') ? 'Approve order' : location.pathname.includes('new-order') ? 'newOrder' : 'Overview'))}</b></div>
          <div className="topbar-actions"><LanguageSelect /><span className="demo-pill"><span /> {supplierAccount ? t('supplierWorkspace') : t('buyerWorkspace')}</span><ResetDemoButton compact /><NotificationBell recipient={supplierAccount ? 'supplier' : 'retailer'} /><button type="button" className="workspace-signout" onClick={signOut}><LogOut size={14} /><span>{t('signOut')}</span></button><div className={`avatar ${supplierAccount ? 'avatar-navy' : 'avatar-saffron'}`}>{supplierAccount ? <Truck size={15} /> : 'R'}</div></div>
        </header>
        <main className="workspace-content">{children}</main>
        <nav className="bottom-nav" aria-label="Mobile navigation">{links.filter(link => ['Dashboard', 'New order', 'My suppliers', 'Messages'].includes(link.label)).map(({ to, key, icon: Icon, end }) => <NavLink key={to} end={end} to={to} className={({ isActive }) => `bottom-link ${isActive ? 'active' : ''}`}><Icon size={19} /><span>{key === 'suppliers' && t('suppliers') === 'My suppliers' ? 'Suppliers' : t(key)}</span></NavLink>)}</nav>
      </div>
    </div>
  )
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}

export function StatusBadge({ status }) {
  const styles = { 'Draft': 'badge-muted', 'Awaiting quotes': 'badge-amber', 'Quotes ready': 'badge-blue', 'Approved': 'badge-green', 'Confirmed': 'badge-green', 'Packed': 'badge-blue', 'Dispatched': 'badge-blue', 'Delivered': 'badge-green', 'Received': 'badge-green', 'In progress': 'badge-blue' }
  return <span className={`status-badge ${styles[status] || 'badge-muted'}`}><i />{status}</span>
}

export function SiteFooter() {
  return <footer className="site-footer"><Brand /><span>© 2026 OrderBridge AI. Built for India’s independent retailers.</span><span>Made for local business, with care <span className="heart">♥</span></span></footer>
}

export function CloseLink({ to }) {
  return <Link to={to} className="icon-button" aria-label="Close"><X size={19} /></Link>
}
