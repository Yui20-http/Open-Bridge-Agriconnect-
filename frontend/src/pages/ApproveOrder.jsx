import { useState } from 'react'
import { ArrowLeft, BadgeCheck, Check, CircleCheck, FileText, ShieldCheck, Truck } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { PageHeading } from '../components/Shared'
import { formatINR } from '../data/mockData'
import { apiClient } from '../api/client'
import { useDemoState } from '../hooks/useDemoState'

export default function ApproveOrder() {
  const [approved, setApproved] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [params] = useSearchParams()
  const { id } = useParams()
  const { state, refresh } = useDemoState(0)
  const slug = params.get('supplier')
  const order = state?.orders ? state.orders.find(item => item.id === id) : state?.order
  const quote = order?.quotes.find(item => item.id === slug)
  const items = order?.items || []
  const isLiveQuote = Boolean(quote && order?.quotes.some(item => item.id === quote.id))
  const itemRows = isLiveQuote
    ? items.map((item, index) => ({ label: `${item.brand} ${item.product} · ${item.quantity} ${item.unit}`, total: quote.prices[index] * item.quantity }))
    : []

  async function confirmApproval() {
    setSaving(true)
    setError('')
    try {
      if (isLiveQuote) {
        await apiClient.demo.approve(order.id, { supplierSlug: quote.id, approved: true })
        await refresh()
      }
      setConfirmed(true)
    } catch (approveError) {
      setError(approveError.message)
    } finally {
      setSaving(false)
    }
  }

  if (!quote || !isLiveQuote) return <div className="approve-page"><PageHeading eyebrow="FINAL REVIEW" title="No quote selected" description="Create an order, receive a supplier quote, and choose it before reviewing approval." action={<Link to="/app/new-order" className="button button-primary">Create an order</Link>} /><Link to="/app" className="back-link"><ArrowLeft size={15} /> Back to dashboard</Link></div>
  if (confirmed) return <div className="approval-success"><div className="success-check"><Check size={30} /></div><span className="eyebrow">ORDER APPROVED</span><h1>Order approved.</h1><p>Your approval is shared with {quote.supplier.name}. Confirm fulfilment details directly with your supplier; OrderBridge does not take payment or arrange delivery.</p><div className="success-order"><div><small>ORDER REFERENCE</small><b>{order.reference}</b></div><div><small>APPROVED TOTAL</small><b>{formatINR(quote.total)}</b></div></div><div className="success-reminder"><ShieldCheck size={17} /> Supplier and retailer workspaces share order updates.</div><Link to={`/app?order=${encodeURIComponent(order.id)}`} className="button button-primary button-large">Track this order</Link></div>
  return <div className="approve-page"><Link to={`/app/rfq/${order.id}`} className="back-link"><ArrowLeft size={15} /> Back to comparison</Link><PageHeading eyebrow="FINAL REVIEW · STEP 3 OF 3" title="Review before you approve" description="Check the supplier, total, and terms. Your approval is always in your hands." />
    <div className="approve-layout"><div className="approve-main"><section className="panel approval-supplier-panel"><div className="approval-supplier-head"><span className={`supplier-dot ${quote.supplier.color}-dot`}>{quote.supplier.initials}</span><div><small>YOUR SELECTED SUPPLIER</small><h2>{quote.supplier.name}</h2><span>{quote.supplier.location} · Quote confirmed {quote.quoteTime || 'today'}</span></div><span className="status-badge badge-green"><i /> Confirmed</span></div><div className="approval-items">{itemRows.map(item => <div key={item.label}><span>{item.label}</span><b>{formatINR(item.total)}</b></div>)}</div><div className="approval-cost-lines"><div><span>Items total</span><b>{formatINR(quote.itemTotal)}</b></div><div><span>Freight</span><b>{quote.freight ? formatINR(quote.freight) : 'Free'}</b></div><div><span>GST</span><b>{formatINR(quote.gst)}</b></div><div><span>Discount</span><b className="discount-value">−{formatINR(quote.discount)}</b></div><div className="approval-total"><span>Total landed cost</span><b>{formatINR(quote.total)}</b></div></div></section><section className="panel terms-panel"><h3><FileText size={17} /> Supplier terms</h3><div><span><Truck size={15} /> Estimated delivery</span><b>{quote.delivery || 'Confirm with supplier'}</b></div><div><span><BadgeCheck size={15} /> Payment terms</span><b>{quote.terms}</b></div><div><span><CircleCheck size={15} /> Quote valid until</span><b>{quote.valid}</b></div></section></div>
      <aside className="approve-aside"><div className="panel approve-check-panel"><div className="approve-shield"><ShieldCheck size={21} /></div><h3>One last check</h3><p>By approving, you’re confirming this order with the supplier — not paying through OrderBridge.</p><label className={`approval-checkbox ${approved ? 'checked' : ''}`}><input type="checkbox" checked={approved} onChange={event => setApproved(event.target.checked)} /><span className="custom-checkbox">{approved && <Check size={13} />}</span><span>I approve this order and agree to the supplier’s terms.</span></label>{error && <p role="alert" className="form-error">{error}</p>}<button className="button button-primary confirm-approval" disabled={!approved || saving} onClick={confirmApproval}>{saving ? 'Recording approval…' : 'Confirm approval'} <Check size={16} /></button><div className="approval-security"><ShieldCheck size={14} /> Your approval is required to proceed.</div></div><div className="approve-help"><b>Need to change something?</b><p>Go back to the comparison to review other suppliers before approving.</p><Link to={`/app/rfq/${order.id}`}>Return to comparison</Link></div></aside></div>
  </div>
}
