import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CirclePlay, FileText, MapPin, MessageCircle, PackageCheck, Pause, Play, Printer, RotateCcw, Send, ShieldCheck, ShoppingBag, Truck, Users } from 'lucide-react'
import './ProductWalkthrough.css'

const stories = {
  retailer: [
    { title: 'Send one familiar message', detail: 'Tell OrderBridge what your shop needs—in the words you already use.', scene: 'message', tag: 'RETAILER · ORDER INTAKE' },
    { title: 'Review the draft', detail: 'Check the products, pack sizes, and quantities before anything is shared.', scene: 'draft', tag: 'RETAILER · YOUR REVIEW' },
    { title: 'Choose your own suppliers', detail: 'Send the request only to the wholesalers you already work with.', scene: 'suppliers', tag: 'RETAILER · YOUR SUPPLIER BOOK' },
    { title: 'Compare the full quote', detail: 'See item prices, freight, GST, delivery, and terms together.', scene: 'quotes', tag: 'RETAILER · CLEAR COMPARISON' },
    { title: 'Approve when you are ready', detail: 'Nothing becomes an order until you explicitly approve a supplier’s quote.', scene: 'approval', tag: 'RETAILER · YOU DECIDE' },
    { title: 'Supplier prepares the order', detail: 'The supplier confirms the purchase order and uses a clear pick list.', scene: 'picklist', tag: 'SUPPLIER · ORDER PREPARATION' },
    { title: 'Plan a sample delivery run', detail: 'Group stops by pincode and date to preview truck fill. This is planning only.', scene: 'route', tag: 'SUPPLIER · ROUTE PLANNING' },
    { title: 'Review a proposed substitute', detail: 'If something is short, the supplier asks. You decide whether to accept the alternative.', scene: 'shortage', tag: 'RETAILER · YOUR APPROVAL' },
    { title: 'Track dispatch and delivery', detail: 'The supplier records invoice details and delivery proof. You confirm receipt.', scene: 'delivery', tag: 'BOTH SIDES · ORDER UPDATE' },
  ],
  supplier: [
    { title: 'Receive a structured request', detail: 'A retailer you already serve sends an itemised request to your supplier inbox.', scene: 'suppliers', tag: 'SUPPLIER · INCOMING REQUEST' },
    { title: 'Reply with your own quote', detail: 'Set prices, MOQ, available stock, delivery estimate, and payment terms.', scene: 'quotes', tag: 'SUPPLIER · YOUR PRICES' },
    { title: 'Wait for the retailer’s decision', detail: 'The retailer compares quotes and explicitly approves one. You stay in control of your prices.', scene: 'approval', tag: 'SUPPLIER · RETAILER DECIDES' },
    { title: 'Confirm and pick the order', detail: 'Work from a structured purchase order and print a simple packing list.', scene: 'picklist', tag: 'SUPPLIER · PICK & PACK' },
    { title: 'Group stops into a sample run', detail: 'Preview pincode and date batches with a basic truck-fill estimate.', scene: 'route', tag: 'SUPPLIER · ROUTE PLANNING' },
    { title: 'Ask before substituting', detail: 'Report a shortage and propose an alternative; the retailer must approve it.', scene: 'shortage', tag: 'SUPPLIER · NO SILENT CHANGES' },
    { title: 'Add your GST invoice details', detail: 'Record invoice metadata for the retailer. This demo does not upload documents.', scene: 'invoice', tag: 'SUPPLIER · INVOICE DETAILS' },
    { title: 'Mark dispatch and delivery', detail: 'Record a proof filename or recipient name, then keep the retailer updated.', scene: 'delivery', tag: 'SUPPLIER · ORDER UPDATES' },
  ],
}

function Scene({ scene }) {
  if (scene === 'message') return <div className="walk-chat"><div className="walk-chat-top"><span className="walk-avatar">RK</span><span><b>Rajesh Kirana Stores</b><small>New order message</small></span><MessageCircle size={16} /></div><div className="walk-chat-bubble">bhaiya 10 carton Parle-G, 5 carton Maggi 70g, 20 packet Surf Excel 1kg</div><div className="walk-chat-note"><Check size={12} /> Message received · ready to review</div></div>
  if (scene === 'draft') return <div className="walk-list"><div className="walk-list-title"><ShoppingBag size={15} /> Review your draft <span>3 items</span></div>{[['Parle-G Gold', '10 cartons'], ['Maggi Masala · 70 g', '5 cartons'], ['Surf Excel · 1 kg', '20 packets']].map(([name, qty], index) => <div className="walk-product" key={name}><span className="walk-product-number">{index + 1}</span><b>{name}</b><span>{qty}</span>{index === 2 && <small>Confirm pack size</small>}</div>)}<div className="walk-action-confirm"><Check size={12} /> You review before sending</div></div>
  if (scene === 'suppliers') return <div className="walk-list"><div className="walk-list-title"><Users size={15} /> Choose who receives your request</div>{[['ST', 'Sharma Traders', 'Masjid Bunder'], ['KW', 'Kalbadevi Wholesale Mart', 'Kalbadevi'], ['BD', 'Bhandup Distributors', 'Bhandup']].map(([initials, name, location], index) => <div className="walk-supplier" key={name}><span className={`walk-avatar walk-avatar-${index}`}>{initials}</span><span><b>{name}</b><small>{location} · Existing supplier</small></span><Check size={15} /></div>)}<div className="walk-action-confirm"><Send size={12} /> Sent to selected suppliers only</div></div>
  if (scene === 'quotes') return <div className="walk-list"><div className="walk-list-title"><FileText size={15} /> Total landed cost <span>Confirmed quotes</span></div>{[['Kalbadevi Wholesale Mart', 'Rs 24,785', 'Mon, 3 Nov'], ['Sharma Traders', 'Rs 25,140', 'Tomorrow']].map(([name, price, date], index) => <div className={`walk-quote ${index === 0 ? 'recommended' : ''}`} key={name}><span><b>{name}</b><small>Items + freight + GST</small></span><strong>{price}</strong><small>{date}</small>{index === 0 && <em>Recommended · review why</em>}</div>)}<div className="walk-action-confirm"><ShieldCheck size={12} /> No supplier is selected for you</div></div>
  if (scene === 'approval') return <div className="walk-approval"><span className="walk-approval-icon"><ShieldCheck size={24} /></span><b>Review before you approve</b><span>Kalbadevi Wholesale Mart</span><strong>Rs 24,785</strong><small>Supplier terms · Payment on delivery</small><div className="walk-approval-check"><span><Check size={12} /></span> I approve this order</div><span className="walk-approval-lock"><BadgeCheck size={12} /> Approval is always yours</span></div>
  if (scene === 'picklist') return <div className="walk-list"><div className="walk-list-title"><PackageCheck size={15} /> Purchase order · OB-2410 <span>Approved</span></div>{[['Parle-G Gold', '10 cartons'], ['Maggi Masala · 70 g', '5 cartons'], ['Surf Excel · 1 kg', '20 packets']].map(([name, qty]) => <div className="walk-pick" key={name}><span>□</span><b>{name}</b><strong>{qty}</strong></div>)}<div className="walk-action-confirm"><Printer size={12} /> Print-ready pick list</div></div>
  if (scene === 'route') return <div className="walk-list"><div className="walk-list-title"><Truck size={15} /> Sample route plan <span>Demo only</span></div>{[['400001', '3 stops', '19 / 24 cases'], ['400008', '1 stop', '7 / 24 cases']].map(([pin, stops, fill]) => <div className="walk-route" key={pin}><span className="walk-route-pin"><MapPin size={14} /></span><span><b>Pincode {pin}</b><small>{stops} · Tue, 3 Nov</small></span><strong>{fill}</strong></div>)}<div className="walk-action-confirm"><Truck size={12} /> No vehicle or delivery is booked</div></div>
  if (scene === 'shortage') return <div className="walk-shortage"><span className="walk-shortage-tag">RETAILER DECISION NEEDED</span><b>Surf Excel · 1 kg</b><span>Requested: 20 packets · Available: 12</span><div className="walk-substitute"><span>Supplier offers</span><b>Surf Excel Easy Wash · 800 g</b><strong>Rs 620 / packet</strong></div><div className="walk-decision"><span>Approve substitute</span><span>Decline</span></div><small>No line changes without your approval.</small></div>
  if (scene === 'invoice') return <div className="walk-invoice"><span className="walk-invoice-icon"><FileText size={20} /></span><b>GST invoice details</b><div><span>Invoice no.</span><strong>ST/2026/104</strong></div><div><span>Supplier GSTIN</span><strong>27ABCDE•••••1Z5</strong></div><div><span>Invoice file</span><strong>invoice.pdf · demo name only</strong></div><small>File is not uploaded in this prototype.</small></div>
  return <div className="walk-delivery"><span className="walk-delivery-icon"><Truck size={24} /></span><div className="walk-delivery-line"><i /><span><b>Confirmed</b><small>Supplier accepted</small></span></div><div className="walk-delivery-line"><i /><span><b>Packed &amp; dispatched</b><small>Supplier shared an update</small></span></div><div className="walk-delivery-line active"><i /><span><b>Delivery proof recorded</b><small>Retailer confirms receipt</small></span></div><span className="walk-final-note"><BadgeCheck size={12} /> No payment through OrderBridge</span></div>
}

export default function ProductWalkthrough({ initialAudience = 'retailer' }) {
  const [audience, setAudience] = useState(initialAudience)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const reduceMotion = useReducedMotion()
  const scenes = stories[audience]
  const current = scenes[step]

  useEffect(() => {
    setAudience(initialAudience)
  }, [initialAudience])

  useEffect(() => {
    if (!playing) return undefined
    const timer = window.setTimeout(() => {
      if (step >= scenes.length - 1) {
        setPlaying(false)
        setStep(0)
      } else {
        setStep(step + 1)
      }
    }, reduceMotion ? 7500 : 5500)
    return () => window.clearTimeout(timer)
  }, [playing, scenes.length, reduceMotion, step])

  function chooseAudience(value) {
    setAudience(value)
    setStep(0)
    setPlaying(false)
  }

  function moveStep(direction) {
    setPlaying(false)
    setStep(index => (index + direction + scenes.length) % scenes.length)
  }

  return <section id="walkthrough" className="product-walkthrough" aria-label="OrderBridge product walkthrough">
    <div className="walkthrough-intro"><span className="eyebrow"><CirclePlay size={14} /> SEE ORDERBRIDGE IN ACTION</span><h2>One short video.<br />Both sides of the order.</h2><p>Watch the retailer and supplier journey, step by step. Captions are included; this demo has no audio.</p></div>
    <div className="walkthrough-player">
      <div className="walkthrough-player-top">
        <div className="walkthrough-audience-switch" role="tablist" aria-label="Walkthrough audience">
          <button type="button" role="tab" aria-selected={audience === 'retailer'} className={audience === 'retailer' ? 'active' : ''} onClick={() => chooseAudience('retailer')}>Retailer journey</button>
          <button type="button" role="tab" aria-selected={audience === 'supplier'} className={audience === 'supplier' ? 'active' : ''} onClick={() => chooseAudience('supplier')}>Supplier journey</button>
        </div>
        <span className="walkthrough-duration">● DEMO VIDEO · ABOUT 1 MIN</span>
      </div>
      <div className="walkthrough-screen" aria-label={`${audience} walkthrough scene ${step + 1} of ${scenes.length}`}>
        <div className="walkthrough-window-bar"><span className="walkthrough-brand"><span className="walkthrough-brand-mark">O</span> OrderBridge <small>DEMO</small></span><div className="walkthrough-window-dots"><i /><i /><i /></div><span>{current.tag}</span></div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${audience}-${step}`} className={`walkthrough-scene scene-${current.scene}`} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -6 }} transition={{ duration: .22 }}><Scene scene={current.scene} /></motion.div>
        </AnimatePresence>
        <div className="walkthrough-caption" aria-live="polite"><span>STEP {String(step + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}</span><div><b>{current.title}</b><p>{current.detail}</p></div></div>
        <div className="walkthrough-progress" role="progressbar" aria-label="Video progress" aria-valuemin={0} aria-valuemax={scenes.length} aria-valuenow={step + 1}><i style={{ width: `${((step + 1) / scenes.length) * 100}%` }} /></div>
      </div>
      <div className="walkthrough-controls">
        <button type="button" className="walkthrough-play" onClick={() => { if (!playing && step === scenes.length - 1) setStep(0); setPlaying(value => !value) }} aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}>{playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Pause' : step === 0 ? 'Play video' : 'Continue video'}</button>
        <div className="walkthrough-step-controls"><button type="button" onClick={() => moveStep(-1)} aria-label="Previous video scene"><ArrowLeft size={15} /></button><span>{step + 1} / {scenes.length}</span><button type="button" onClick={() => moveStep(1)} aria-label="Next video scene"><ArrowRight size={15} /></button></div>
        <button type="button" className="walkthrough-replay" onClick={() => { setStep(0); setPlaying(false) }}><RotateCcw size={13} /> Start over</button>
      </div>
      <div className="walkthrough-safety"><ShieldCheck size={14} /> Prototype walkthrough · sample data only · no messages, payments, orders, uploads, or delivery are triggered.</div>
    </div>
  </section>
}
