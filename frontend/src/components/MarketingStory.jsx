import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BadgeCheck, Check, ChevronDown, CircleHelp, IndianRupee, MessageCircle, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Store, Truck, Users, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatINR, quoteData, suppliers } from '../data/mockData'

const sampleOrder = 'bhaiya 10 carton Parle-G, 5 carton Maggi 70g, 20 packet Surf Excel 1kg'
const productLines = [
  ['Parle-G Gold', '10 cartons'],
  ['Maggi Masala · 70 g', '5 cartons'],
  ['Surf Excel · 1 kg', '20 packets'],
]

export function HeroOrderDemo() {
  const [message, setMessage] = useState(sampleOrder)
  const [typed, setTyped] = useState('')
  const [stage, setStage] = useState(0)
  const [approved, setApproved] = useState(false)
  const timers = useRef([])
  const reducedMotion = useReducedMotion()

  function stopTimers() {
    timers.current.forEach(timer => window.clearTimeout(timer))
    timers.current = []
  }
  function later(callback, delay) {
    timers.current.push(window.setTimeout(callback, delay))
  }
  function playDemo() {
    stopTimers()
    setApproved(false)
    if (reducedMotion) {
      setTyped(message)
      setStage(4)
      return
    }
    setStage(1)
    setTyped('')
    let character = 0
    const typeNext = () => {
      character += 1
      setTyped(message.slice(0, character))
      if (character < message.length) later(typeNext, 24)
      else later(() => setStage(2), 500)
    }
    later(typeNext, 260)
    later(() => setStage(current => Math.max(current, 3)), message.length * 24 + 1300)
    later(() => setStage(4), message.length * 24 + 2050)
  }
  useEffect(() => {
    const timer = window.setTimeout(playDemo, 250)
    return () => {
      window.clearTimeout(timer)
      stopTimers()
    }
  }, [])
  useEffect(() => {
    if (stage === 4) setTyped(message)
  }, [message, stage])

  return <div className={`preview-wrap hero-demo hero-demo-stage-${stage}`}>
    <div className="preview-glow" />
    <div className="preview-card hero-demo-card">
      <div className="preview-head"><div className="preview-title"><span className="preview-mark"><ShoppingBag size={17} /></span><div><b>One order, a clearer choice</b><small>Mumbai · Existing suppliers only</small></div></div><span className="demo-live-pill"><i /> {stage < 4 ? 'LIVE DEMO' : 'REVIEW'}</span></div>
      <label className="hero-message-label" htmlFor="hero-order-message"><MessageCircle size={13} /> YOUR ORDER MESSAGE</label>
      <textarea id="hero-order-message" className="hero-message-input" value={stage > 0 && stage < 4 ? typed : message} onChange={event => { setMessage(event.target.value); setTyped(event.target.value); setStage(0) }} onFocus={() => { if (stage > 0 && stage < 4) { stopTimers(); setStage(0) } }} aria-label="Edit the sample WhatsApp order" />
      <div className="hero-flow"><span className={stage >= 2 ? 'flow-step done' : 'flow-step'}><Sparkles size={12} /> Draft</span><i /><span className={stage >= 3 ? 'flow-step done' : 'flow-step'}><Users size={12} /> Supplier quotes</span><i /><span className={stage >= 4 ? 'flow-step done' : 'flow-step'}><BadgeCheck size={12} /> You decide</span></div>
      <AnimatePresence mode="wait">
        {stage >= 2 && <motion.div key="lines" className="demo-line-items" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: .22 }}>
          <div className="demo-table-heading"><span>REVIEWED LINE ITEMS</span><span>QTY</span></div>
          {productLines.map(([product, quantity], index) => <div className="demo-product-line" key={product} style={{ transitionDelay: `${index * 40}ms` }}><span><b>{product}</b>{index === 2 && <small className="demo-confirm-note">Pack size checked by retailer</small>}</span><span>{quantity}</span></div>)}
        </motion.div>}
      </AnimatePresence>
      <AnimatePresence>
        {stage >= 3 && <motion.div className="demo-quotes" initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>
          <div className="demo-table-heading"><span>CONFIRMED LANDED TOTAL</span><span>DELIVERY</span></div>
          {quoteData.filter(quote => quote.confirmed).map((quote, index) => <div className={`demo-quote-row ${quote.id === 'kalbadevi' ? 'demo-quote-best' : ''}`} key={quote.id}>
            <span className={`supplier-dot ${quote.supplier.color}-dot`}>{quote.supplier.initials}</span><b>{quote.supplier.name.split(' ')[0]}</b><strong>{formatINR(quote.total)}</strong><small>{index === 0 ? 'Tomorrow' : 'Mon, 3 Nov'}</small>
            {quote.id === 'kalbadevi' && stage === 4 && <span className="demo-recommendation"><BadgeCheck size={11} /> Lowest confirmed total</span>}
          </div>)}
          <p className="demo-explanation"><ShieldCheck size={13} /> Best total cost, with all quoted charges included. Nothing is selected for you.</p>
        </motion.div>}
      </AnimatePresence>
      {stage >= 4 ? <div className="demo-approval">
        <label><input type="checkbox" checked={approved} onChange={event => setApproved(event.target.checked)} /><span className="demo-fake-checkbox">{approved && <Check size={11} />}</span>I’ve reviewed this quote and approve it.</label>
        <span className="demo-approval-state">{approved ? 'Demo only · No order was placed' : 'Your approval is always required'}</span>
      </div> : <div className="demo-waiting"><span className="demo-spinner" />{stage < 2 ? 'Turning your message into a draft…' : 'Requesting quotes from your suppliers…'}</div>}
      <div className="hero-demo-footer"><span><ShieldCheck size={13} /> No marketplace. No payment through OrderBridge.</span><button className="replay-demo" onClick={playDemo} aria-label="Replay the interactive order demo"><RotateCcw size={13} /> Replay</button></div>
    </div>
  </div>
}

const audienceContent = {
  retailer: {
    label: 'For retailers',
    title: 'One request to the wholesalers you already know.',
    body: 'Build your own supplier book, turn a chat-style message into line items, then compare full quotes before you approve.',
    points: ['Choose exactly who receives an RFQ', 'Confirm uncertain brands, sizes, and packs', 'See price, freight, GST, MOQ, and timing together'],
    icon: Store,
  },
  wholesaler: {
    label: 'For wholesalers',
    title: 'A clear request from a customer you already serve.',
    body: 'Reply with your price, MOQ, stock, delivery estimate, and terms. Your customer compares the quote and orders directly from you.',
    points: ['No public marketplace or competing seller list', 'You stay the seller of record and issue the invoice', 'No platform-held funds or delivery fleet'],
    icon: Truck,
  },
}

export function AudienceHow() {
  const [audience, setAudience] = useState('retailer')
  const reduceMotion = useReducedMotion()
  const content = audienceContent[audience]
  const Icon = content.icon
  return <section id="how-it-works" className="section how-section story-section story-reveal">
    <div className="section-heading centered"><span className="eyebrow">A BETTER BUYING WORKFLOW</span><h2>One order. Multiple existing wholesalers.<br className="desktop-break" /> One clear comparison.</h2><p>No new marketplace to learn. Just a clearer way to work with the people you already trust.</p></div>
    <div className="audience-tabs" role="tablist" aria-label="Choose who you are"><button role="tab" aria-selected={audience === 'retailer'} className={audience === 'retailer' ? 'active' : ''} onClick={() => setAudience('retailer')}><Store size={15} /> Retailer</button><button role="tab" aria-selected={audience === 'wholesaler'} className={audience === 'wholesaler' ? 'active' : ''} onClick={() => setAudience('wholesaler')}><Truck size={15} /> Wholesaler</button></div>
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={audience} className="audience-panel" role="tabpanel" initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -5 }} transition={{ duration: .2 }}>
        <div className="audience-copy"><div className="audience-icon"><Icon size={20} /></div><span className="eyebrow">{content.label.toUpperCase()}</span><h3>{content.title}</h3><p>{content.body}</p><ul>{content.points.map(point => <li key={point}><Check size={15} />{point}</li>)}</ul><Link to={audience === 'retailer' ? '/app' : '/supplier'} className="inline-link">Explore the {audience} demo <ArrowRight size={14} /></Link></div>
        <div className="steps-grid audience-steps">{[
          ['01', audience === 'retailer' ? 'Send your order' : 'Receive an RFQ', audience === 'retailer' ? 'Type a message, paste a list, or record a voice note.' : 'See a structured request from a retailer you know.', MessageCircle],
          ['02', audience === 'retailer' ? 'Review the draft' : 'Share your quote', audience === 'retailer' ? 'Check each product, pack size, and quantity.' : 'Enter pricing, MOQ, stock, timing, and terms.', PackageCheck],
          ['03', audience === 'retailer' ? 'Compare quotes' : 'Stay in the conversation', audience === 'retailer' ? 'See total landed cost across your chosen suppliers.' : 'The retailer reviews and approves directly with you.', BadgeCheck],
        ].map(([number, title, text, StepIcon]) => <article key={number} className="step-card"><div className="step-top"><span className="step-number">{number}</span><span className="step-icon"><StepIcon size={18} /></span></div><h3>{title}</h3><p>{text}</p></article>)}</div>
      </motion.div>
    </AnimatePresence>
    <div className="how-process-note"><span className="process-dot" /> No quote is an order. Retailer approval is a separate, explicit step.</div>
  </section>
}

export function WhoItIsFor() {
  const columns = [
    { title: 'Retailer marketplaces', subtitle: 'Seller and product discovery', points: ['May introduce new sellers', 'Can centralise discovery', 'Focus varies by service'], icon: ShoppingBag },
    { title: 'Supplier sales tools', subtitle: 'Catalogue and order capture', points: ['Help a supplier present products', 'Often streamline supplier-side sales', 'Buyer comparison varies'], icon: Store },
    { title: 'ERP & accounting', subtitle: 'Business records and operations', points: ['Help manage accounts and stock', 'Remain important systems of record', 'Not designed around cross-supplier RFQs'], icon: WalletCards },
    { title: 'OrderBridge', subtitle: 'Retailer-controlled procurement', points: ['Your existing suppliers, chosen by you', 'Comparable, quote-based landed costs', 'Approvals and supplier relationships stay direct'], icon: BadgeCheck, highlight: true },
  ]
  return <div className="positioning-grid">{columns.map(({ title, subtitle, points, icon: Icon, highlight }) => <article className={`positioning-card ${highlight ? 'positioning-highlight' : ''}`} key={title}><span className="positioning-icon"><Icon size={17} /></span><div><h3>{title}</h3><small>{subtitle}</small></div><ul>{points.map(point => <li key={point}><Check size={12} />{point}</li>)}</ul></article>)}</div>
}

export function MoneyFlow() {
  return <section className="money-section story-section story-reveal">
    <div className="money-inner"><div className="money-copy"><span className="eyebrow">SOFTWARE, NOT A MIDDLEMAN</span><h2>Your payment goes<br />straight to your supplier.</h2><p>OrderBridge helps compare and communicate. It never buys, resells, holds funds, or arranges delivery.</p><ul><li><Check size={15} /> Supplier is the seller of record</li><li><Check size={15} /> Supplier issues the GST invoice</li><li><Check size={15} /> Retailer pays supplier directly</li></ul></div>
      <div className="money-diagram" aria-label="Retailer pays wholesaler directly; OrderBridge only supports the workflow">
        <div className="money-party retailer-party"><span><Store size={19} /></span><b>Retailer</b><small>Reviews and approves</small></div>
        <div className="money-flow-lines"><div className="money-arrow money-order-arrow"><i /><span><PackageCheck size={14} /> Order & approval</span><i /></div><div className="money-arrow money-payment-arrow"><i /><span><IndianRupee size={14} /> Direct payment</span><i /></div><div className="bridge-software"><BadgeCheck size={15} /> OrderBridge software <small>Compare · communicate · record</small></div></div>
        <div className="money-party supplier-party"><span><Truck size={19} /></span><b>Wholesaler</b><small>Supplies and invoices</small></div>
        <span className="money-caption">Money never passes through OrderBridge</span>
      </div>
    </div>
  </section>
}

export function RoiCalculator() {
  const [orders, setOrders] = useState(30)
  const [basket, setBasket] = useState(8000)
  const monthlySpend = orders * basket
  const estimatedSavings = Math.round(monthlySpend * .02)
  const hours = Math.round(orders * 15 / 60 * 10) / 10
  return <section className="section roi-section story-section story-reveal">
    <div className="section-heading centered"><span className="eyebrow">A SMALLER BUYING ADMIN LOAD</span><h2>What could a clearer comparison mean?</h2><p>Adjust the example to your shop. These are illustrative assumptions, not a savings promise.</p></div>
    <div className="roi-card"><div className="roi-inputs">
      <label>Orders per month <b>{orders}</b><input type="range" min="5" max="120" step="5" value={orders} onChange={event => setOrders(Number(event.target.value))} aria-label="Orders per month" /></label>
      <label>Average order value <b>{formatINR(basket)}</b><input type="range" min="2000" max="30000" step="1000" value={basket} onChange={event => setBasket(Number(event.target.value))} aria-label="Average order value in rupees" /></label>
      <div className="roi-assumption"><CircleHelp size={15} /> Illustrative scenario: 2% compared-cost difference and 15 minutes less manual comparison per order. Actual outcomes vary.</div>
    </div><div className="roi-results"><div className="roi-result"><span>Example spend compared / month</span><b>{formatINR(monthlySpend)}</b></div><div className="roi-result"><span>Illustrative cost difference</span><b className="roi-green">{formatINR(estimatedSavings)} <small>/ month</small></b></div><div className="roi-result"><span>Potential comparison time back</span><b>{hours} <small>hours / month</small></b></div><Link to="/app" className="button button-primary">Try the demo <ArrowRight size={15} /></Link></div></div>
  </section>
}

export function PilotTimeline() {
  return <section className="pilot-section story-section story-reveal"><div className="pilot-inner">
    <div className="section-heading centered"><span className="eyebrow">A FOCUSED MUMBAI PILOT</span><h2>Start close. Learn together.</h2><p>Prove the buyer-side workflow in one dense wholesale and retail micro-market before expanding.</p></div>
    <div className="pilot-route"><div className="pilot-node"><span>01</span><div><b>Masjid Bunder · Crawford Market</b><small>Work with existing FMCG wholesalers</small></div></div><div className="pilot-route-line"><i /><i /><i /></div><div className="pilot-node"><span>02</span><div><b>Bhandup · Mulund</b><small>Support neighbourhood retailers</small></div></div></div>
    <div className="pilot-gates"><div><Users size={17} /><b>5 suppliers</b><small>Sharing accurate quotes</small></div><div><Store size={17} /><b>20 retailers</b><small>Trialling the workflow</small></div><div><PackageCheck size={17} /><b>Repeat orders</b><small>Core product-market signal</small></div><div><IndianRupee size={17} /><b>5+ paying accounts</b><small>Revenue is SaaS, not GMV</small></div></div>
  </div></section>
}

const faqs = [
  ['Is OrderBridge a marketplace?', 'No. Retailers invite or select their own existing suppliers. OrderBridge does not list a public seller marketplace, buy goods, or resell products.'],
  ['Who receives the money and issues the invoice?', 'The retailer pays the wholesaler directly. The wholesaler remains the seller of record and issues the GST invoice. OrderBridge does not hold or move funds.'],
  ['Does AI place or approve orders?', 'No. AI can help draft line items, but the retailer reviews the original message alongside the draft, confirms uncertain products or pack sizes, and explicitly approves any order.'],
  ['Does OrderBridge handle delivery or inventory?', 'No. Suppliers coordinate delivery directly with their retail customers. OrderBridge does not hold inventory or run a delivery fleet.'],
  ['Will this replace my accounting or ERP software?', 'No. The product is intended to complement tools such as Tally or other accounting systems, not replace them. Integrations are a future phase.'],
]

export function Faq() {
  const [open, setOpen] = useState(0)
  const reduceMotion = useReducedMotion()
  return <section id="faq" className="section faq-section story-section story-reveal"><div className="faq-layout">
    <div className="section-heading"><span className="eyebrow">GOOD QUESTIONS</span><h2>Clear answers.<br />No fine-print surprises.</h2><p>If we compare your suppliers, your shop stays in charge.</p><Link to="/app" className="inline-link">Explore the prototype <ArrowRight size={14} /></Link></div>
    <div className="faq-list">{faqs.map(([question, answer], index) => <article className={`faq-item ${open === index ? 'faq-open' : ''}`} key={question}>
      <h3><button aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}>{question}<motion.span animate={{ rotate: open === index ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : .18 }}><ChevronDown size={17} /></motion.span></button></h3>
      <AnimatePresence initial={false}>{open === index && <motion.div className="faq-answer" initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduceMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .2 }}><p>{answer}</p></motion.div>}</AnimatePresence>
    </article>)}</div>
  </div></section>
}
