import { Suspense, lazy, useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, BadgeCheck, BarChart3, Check, ChevronDown, CircleCheck, CirclePlay, ClipboardList, FileText, Menu, MessageCircle, Sparkles, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand, SiteFooter } from '../components/Shared'
import ProductWalkthrough from '../components/ProductWalkthrough'
import { useReducedMotion } from 'framer-motion'
import {
  AudienceHow,
  Faq,
  MoneyFlow,
  PilotTimeline,
  RoiCalculator,
  WhoItIsFor,
} from '../components/MarketingStory'

const ProcurementShowcase = lazy(() => import('../components/ProcurementShowcase'))

function NavBar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      document.documentElement.style.setProperty('--scroll-progress', scrollable > 0 ? `${window.scrollY / scrollable}` : '0')
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return <header className={`landing-nav ${scrolled ? 'landing-nav-scrolled' : ''}`}>
    <div className="landing-nav-inner">
      <Brand />
      <button className="landing-menu-button" onClick={() => setMenuOpen(open => !open)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen}><Menu size={19} /></button>
      <nav className={`landing-links ${menuOpen ? 'landing-links-open' : ''}`} aria-label="Main navigation">
        <a onClick={() => setMenuOpen(false)} href="#how-it-works">How it works</a>
        <a onClick={() => setMenuOpen(false)} href="#walkthrough">Watch the video</a>
        <a onClick={() => setMenuOpen(false)} href="#why-orderbridge">Why OrderBridge</a>
        <a onClick={() => setMenuOpen(false)} href="#pricing">Pricing</a>
        <a onClick={() => setMenuOpen(false)} href="#faq">FAQ</a>
      </nav>
      <div className="landing-account-actions"><Link className="landing-login-link" to="/login">Sign in</Link><Link className="button button-primary nav-cta" to="/login?role=buyer">Try the demo <ArrowRight size={16} /></Link></div>
    </div>
    <div className="scroll-progress" aria-hidden="true" />
  </header>
}

function TrustStrip() {
  return <section className="trust-strip" aria-label="Our commitments">
    <div><span className="trust-icon"><CircleCheck size={17} /></span><b>You approve every order.</b> AI never orders or pays on its own.</div>
    <span className="trust-separator" />
    <div><span className="trust-icon trust-icon-blue"><BadgeCheck size={17} /></span>Suppliers stay the seller of record.</div>
    <span className="trust-separator" />
    <div><span className="trust-icon trust-icon-grey"><Check size={17} /></span>No inventory, delivery, or held funds.</div>
  </section>
}

function Pricing() {
  const [annual, setAnnual] = useState(false)
  const plans = [
    { name: 'Free', monthly: '0', annual: '0', detail: 'A better way to place your next order.', features: ['Up to 10 orders / month', 'Up to 3 suppliers', 'Quote comparisons', 'WhatsApp-style order drafts'], cta: 'Start for free' },
    { name: 'Plus', monthly: '299', annual: '249', detail: 'For growing neighbourhood stores.', featured: true, features: ['Unlimited orders', 'Up to 10 suppliers', 'Smart SKU suggestions', 'Order history & insights'], cta: 'Try the demo' },
    { name: 'Pro', monthly: '599–999', annual: '499–849', detail: 'For busy retailers with more to manage.', features: ['Everything in Plus', 'More supplier connections', 'Advanced spend insights', 'Priority support'], cta: 'Talk to our team' },
  ]
  return <section id="pricing" className="section pricing-section story-section">
    <div className="section-heading centered"><span className="eyebrow">STRAIGHTFORWARD PRICING</span><h2>Start small. Grow when ready.</h2><p>No commissions on your orders. No surprises. Pick what fits your shop.</p>
      <div className="billing-toggle" aria-label="Billing period"><span className={!annual ? 'active' : ''}>Monthly</span><button role="switch" aria-checked={annual} onClick={() => setAnnual(value => !value)} aria-label="Toggle annual billing"><i /></button><span className={annual ? 'active' : ''}>Annual <b>Save 2 months</b></span></div>
    </div>
    <div className="pricing-grid">{plans.map(plan => <article className={`price-card ${plan.featured ? 'price-featured' : ''}`} key={plan.name}>
      {plan.featured && <div className="popular-label">MOST POPULAR</div>}<div className="plan-name">{plan.name}</div><p>{plan.detail}</p>
      <div className="price"><span>Rs</span> {annual ? plan.annual : plan.monthly}<small>{plan.name === 'Free' ? 'forever' : annual ? '/ month, billed yearly' : '/ month'}</small></div>
      <Link to="/login?role=buyer" className={`button ${plan.featured ? 'button-primary' : 'button-secondary'} price-cta`}>{plan.cta}<ArrowRight size={15} /></Link>
      <div className="plan-includes">INCLUDES</div><ul>{plan.features.map(feature => <li key={feature}><Check size={15} />{feature}</li>)}</ul>
    </article>)}</div>
    <p className="pricing-note">Illustrative pilot pricing, not an offer. No transaction commission in the pilot.</p>
  </section>
}

function Landing() {
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    if (reduceMotion) return undefined
    let disposed = false
    let context
    import('gsap').then(async ({ gsap }) => {
      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      if (disposed) return
      gsap.registerPlugin(ScrollTrigger)
      context = gsap.context(() => {
        gsap.utils.toArray('.story-reveal').forEach(element => {
          gsap.fromTo(element, { y: 22, autoAlpha: 0 }, {
            y: 0,
            autoAlpha: 1,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: { trigger: element, start: 'top 88%', once: true },
          })
        })
      })
    }).catch(error => {
      console.error('Unable to load marketing scroll animations.', error)
    })
    return () => {
      disposed = true
      context?.revert()
    }
  }, [reduceMotion])

  return <div className="landing">
    <NavBar />
    <main>
      <section className="hero-section hero-section-editorial">
        <div className="hero-inner">
          <div className="hero-copy"><div className="hero-kicker"><span className="kicker-spark"><Sparkles size={14} /></span> A smarter way to restock <span className="kicker-location">· Mumbai first</span></div>
            <h1>Your wholesalers.<br /><span>Your prices.</span><br />One clear order.</h1>
            <p className="hero-subtitle">One order. Multiple existing wholesalers. One clear comparison. Restock with confidence — without changing how you do business.</p>
            <div className="hero-actions"><Link to="/login?role=buyer" className="button button-primary button-large">Buyer demo login <ArrowRight size={18} /></Link><a className="button button-secondary button-large" href="#wholesalers">For wholesalers <ArrowUpRight size={17} /></a></div>
            <a className="hero-video-link" href="#walkthrough"><CirclePlay size={15} /> Watch the 1-minute video walkthrough <ArrowRight size={13} /></a>
            <div className="hero-proof"><span className="proof-avatars"><i>ST</i><i>KW</i><i>BD</i></span><span>Built around <b>your existing suppliers</b></span><span className="proof-divider" /><span><BadgeCheck size={15} /> You approve every order</span></div>
          </div>
          <Suspense fallback={<div className="procurement-showcase-fallback" aria-label="Loading animated procurement showcase" />}>
            <ProcurementShowcase />
          </Suspense>
        </div>
        <a className="scroll-cue" href="#problem"><span>Scroll to see how it works</span><ChevronDown size={14} /></a>
      </section>
      <TrustStrip />
      <ProductWalkthrough />
      <section id="problem" className="section problem-section story-section story-reveal"><div className="section-heading centered"><span className="eyebrow">THE OLD WAY IS A LOT OF WORK</span><h2>Buying stock shouldn’t<br className="desktop-break" /> take your whole morning.</h2><p>Orders get scattered across calls, chats, and paper. Comparing them shouldn’t be another job.</p></div><div className="problem-grid">
        <div className="problem-card"><div className="problem-icon orange-icon"><Sparkles size={20} /></div><div><h3>Orders everywhere</h3><p>Calls while serving customers. WhatsApp messages in ten different threads. Paper notes that go missing.</p><div className="problem-tags"><span>Calls</span><span>WhatsApp</span><span>PDFs</span></div></div></div>
        <div className="problem-card"><div className="problem-icon blue-icon"><Check size={20} /></div><div><h3>Comparing by memory</h3><p>Different prices, changing delivery charges, different pack sizes. Which quote actually costs less?</p><div className="problem-tags"><span>Time-consuming</span><span>Hard to compare</span></div></div></div>
        <div className="problem-card problem-solution"><div className="solution-check"><Check size={19} /></div><div><h3>One clear view</h3><p>Send one order. Get supplier quotes back in a format that makes the whole picture clear.</p><Link to="/login?role=buyer" className="inline-link">See the buyer demo <ArrowRight size={14} /></Link></div></div>
      </div></section>
      <AudienceHow />
      <section id="why-orderbridge" className="section why-section story-section story-reveal"><div className="section-heading centered"><span className="eyebrow">THE BUYER-SIDE DIFFERENCE</span><h2>Keep your suppliers.<br />Get a clearer way to buy.</h2><p>OrderBridge fits alongside the tools you already use. It helps you compare; it doesn’t replace your relationships or your books.</p></div><WhoItIsFor /></section>
      <MoneyFlow />
      <RoiCalculator />
      <section id="features" className="section features-section story-section story-reveal"><div className="section-heading"><span className="eyebrow">MADE FOR YOUR EVERYDAY</span><h2>Useful tools for the<br />way your shop works.</h2><p>Simple procurement support, designed around your existing suppliers.</p></div><div className="features-grid">
        {[
          ['Your supplier book', 'Bring your existing trusted wholesalers. Your relationships stay yours.', Users],
          ['WhatsApp & voice intake', 'Order in the way you already talk. Hinglish and voice notes welcome.', MessageCircle],
          ['Careful SKU matching', 'Match product names, brands, and pack sizes with your confirmation.', Sparkles],
          ['Multi-supplier quotes', 'One request reaches only the suppliers you choose.', FileText],
          ['True landed-cost view', 'Compare item totals, freight, GST, and confirmed discounts.', BarChart3],
          ['Order history', 'Every draft, quote, and approval in one easy-to-find place.', ClipboardList],
        ].map(([title, text, FeatureIcon], i) => <article className="feature-card" key={title}><span className={`feature-icon feature-icon-${i % 3}`}><FeatureIcon size={19} /></span><h3>{title}</h3><p>{text}</p></article>)}
      </div></section>
      <Pricing />
      <PilotTimeline />
      <Faq />
      <section id="wholesalers" className="wholesaler-cta"><div className="wholesaler-inner"><div><span className="eyebrow">FOR WHOLESALERS</span><h2>Quotes made clearer for everyone.</h2><p>Get structured requests from retailers you already work with. No new marketplace, just a better way to share your quote.</p></div><Link to="/login?role=supplier" className="button button-secondary">Supplier demo login <ArrowUpRight size={16} /></Link></div></section>
      <section className="final-cta story-reveal"><div className="final-icon"><BadgeCheck size={22} /></div><h2>Your next order, a little simpler.</h2><p>Explore the sample buyer and supplier workspaces. No sign-up needed.</p><Link to="/login?role=buyer" className="button button-primary button-large">Choose a demo workspace <ArrowRight size={17} /></Link><span className="final-assurance"><BadgeCheck size={15} /> Your order. Your suppliers. Your approval.</span></section>
    </main>
    <SiteFooter />
  </div>
}

export default Landing
