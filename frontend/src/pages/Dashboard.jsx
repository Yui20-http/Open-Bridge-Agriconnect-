import { ArrowRight, ArrowUpRight, Clock3, IndianRupee, PackageCheck, Plus, ShoppingBag, Sparkles, TrendingDown, Check } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeading, StatusBadge } from '../components/Shared'
import { formatINR } from '../data/mockData'
import { useDemoState } from '../hooks/useDemoState'
import { apiClient } from '../api/client'
import { useState } from 'react'
import DirectUpiPayment from '../components/DirectUpiPayment'
import RetailerTrustActions from '../components/RetailerTrustActions'
import { useLocale } from '../i18n/LocaleContext'
import './Dashboard.css'

const stats = [
  { title: 'Open RFQs', icon: ShoppingBag, tone: 'blue' },
  { title: 'Orders this month', value: '—', note: 'Order history not connected', icon: PackageCheck, tone: 'green' },
  { title: 'Estimated savings', value: '—', note: 'Compare quotes to estimate', icon: TrendingDown, tone: 'orange' },
  { title: 'Avg. quote time', value: '—', note: 'No response history yet', icon: Clock3, tone: 'purple' },
]

function getDemoOrderStatus(order) {
  if (order.status === 'requested') return order.quotes.length ? 'Quotes ready' : 'Awaiting quotes'
  if (order.status === 'quotes_ready') return 'Quotes ready'
  if (order.status === 'approved') return 'Approved'
  if (order.status === 'confirmed') return 'Confirmed'
  if (order.status === 'packed') return 'Packed'
  if (order.status === 'dispatched') return 'Dispatched'
  if (order.status === 'delivered') return 'Delivered'
  if (order.status === 'preparing' || order.status === 'ready_for_pickup') return 'In progress'
  if (order.status === 'received') return 'Received'
  return 'Draft'
}

function RetailerFirstRun({ state }) {
  const { t } = useLocale()
  const profileDone = Boolean(state?.retailerProfile?.shopName)
  const supplierDone = Boolean(state?.retailerProfile?.supplierSlugs?.length)
  const orderDone = Boolean(state?.order?.items?.length)
  const comparisonDone = Boolean(state?.order?.quotes?.length)
  const checklist = [
    { done: profileDone, label: t('checklistProfile'), href: '/onboarding' },
    { done: supplierDone, label: t('checklistSupplier'), href: profileDone ? '/app/suppliers' : '/onboarding' },
    { done: orderDone, label: t('checklistOrder'), href: '/app/new-order' },
    { done: comparisonDone, label: t('checklistCompare'), href: state?.order?.id ? `/app/rfq/${state.order.id}` : '/app/new-order' },
  ]
  return <section className="panel retailer-first-run">
    <div><span className="eyebrow">{t('onboardingChecklist')}</span><h2>{profileDone ? state.retailerProfile.shopName : t('onboardingTitle')}</h2><p>{t('checklistIntro')}</p></div>
    <ol>{checklist.map((item, index) => <li key={item.label}><span className={item.done ? 'first-run-check done' : 'first-run-check'}>{item.done ? <Check size={12} /> : index + 1}</span><Link to={item.href}>{item.label}</Link>{item.done && <small>{t('checklistDone')}</small>}</li>)}</ol>
  </section>
}

export default function Dashboard({ showOrders = false, settings = false }) {
  const { state, refresh } = useDemoState()
  const { t } = useLocale()
  const [searchParams] = useSearchParams()
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')
  const [selectedOrderId, setSelectedOrderId] = useState(searchParams.get('order') || '')
  const allOrders = state?.orders?.length ? state.orders : (state?.order?.items?.length ? [state.order] : [])
  const liveOrder = allOrders.find(order => order.id === selectedOrderId) || state?.order
  const activeOrder = Boolean(liveOrder?.items?.length)
  const displayedOrders = allOrders.map(order => ({
    id: order.reference,
    orderId: order.id,
    date: new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    items: order.items.map(item => item.product).join(', '),
    suppliers: order.supplierSlugs.length,
    value: order.quotes.length ? formatINR(Math.min(...order.quotes.map(quote => quote.total))) : 'Awaiting quotes',
    status: getDemoOrderStatus(order),
    live: order.id === liveOrder?.id,
  }))
  const openRfqCount = displayedOrders.filter(order => ['Draft', 'Awaiting quotes', 'Quotes ready'].includes(order.status)).length
  const quotesReadyCount = displayedOrders.filter(order => order.status === 'Quotes ready').length
  const confirmedTotals = liveOrder?.quotes.map(quote => quote.total) || []
  const estimatedSavings = confirmedTotals.length > 1
    ? formatINR(Math.max(...confirmedTotals) - Math.min(...confirmedTotals))
    : 'Awaiting quotes'
  const dashboardStats = stats.map(stat => {
    if (stat.title === 'Open RFQs') {
      return {
        ...stat,
        value: String(openRfqCount),
        note: `${quotesReadyCount} quote${quotesReadyCount === 1 ? '' : 's'} ready to review`,
        link: liveOrder?.id ? `/app/rfq/${liveOrder.id}` : '/app/new-order',
      }
    }
    if (stat.title === 'Estimated savings') {
      return {
        ...stat,
        value: activeOrder ? estimatedSavings : '—',
        note: confirmedTotals.length > 1 ? 'Potential difference between quotes' : 'Compare quotes to estimate',
      }
    }
    return stat
  })

  async function confirmReceived() {
    setUpdating(true)
    setError('')
    try {
      await apiClient.demo.updateOrderStatus(liveOrder.id, 'received')
      await refresh()
    } catch (statusError) {
      setError(statusError.message)
    } finally {
      setUpdating(false)
    }
  }

  async function decideSubstitution(shortageId, approved) {
    setUpdating(true)
    setError('')
    try {
      await apiClient.demo.respondShortage(liveOrder.id, shortageId, approved)
      await refresh()
    } catch (decisionError) {
      setError(decisionError.message)
    } finally {
      setUpdating(false)
    }
  }

  if (settings) return <div className="empty-panel"><div className="empty-icon"><Sparkles size={22} /></div><h2>Your preferences, your way.</h2><p>Settings are part of the interactive demo. No account or personal data is saved.</p><Link to="/app" className="button button-secondary">Back to dashboard</Link></div>
  return <div className="dashboard-page">
    <PageHeading eyebrow={showOrders ? 'ORDER HISTORY' : 'BUYER WORKSPACE'} title={showOrders ? 'Your orders' : 'Your buying overview'} description={showOrders ? 'Every order, from first draft to delivery.' : 'Here’s what’s happening with your buying today.'} action={<Link to="/app/new-order" className="button button-primary"><Plus size={17} /> New order</Link>} />
    {!showOrders && <div className="stats-grid">{dashboardStats.map(({ title, value, note, icon: Icon, tone, link }) => <article className="stat-card" key={title}><div className="stat-top"><span>{title}</span><span className={`stat-icon ${tone}`}><Icon size={17} /></span></div><strong>{value}</strong><small>{note}</small>{link && <Link to={link} className="stat-open" aria-label="View open RFQ"><ArrowUpRight size={16} /></Link>}</article>)}</div>}
    {!showOrders && <RetailerFirstRun state={state} />}
    {!showOrders && activeOrder && <section className="panel live-order-tracking"><div className="live-order-heading"><div><span className="eyebrow">LIVE DEMO ORDER · {liveOrder.reference}</span><h2>Order progress</h2><p>Supplier-reported status; you confirm receipt and any substitute.{liveOrder.branchName ? ` · ${liveOrder.branchName}${liveOrder.warehouseName ? ` / ${liveOrder.warehouseName}` : ''}` : ''}</p></div><div className="live-order-controls">{allOrders.length > 1 && <label>Purchase order<select aria-label="Select purchase order to track" value={liveOrder.id} onChange={event => setSelectedOrderId(event.target.value)}>{allOrders.map(item => <option value={item.id} key={item.id}>{item.reference} · {getDemoOrderStatus(item)}</option>)}</select></label>}<StatusBadge status={getDemoOrderStatus(liveOrder)} /></div></div><div className="timeline-steps">{liveOrder.timeline.map((event, index) => <div className="timeline-step" key={`${event.status}-${index}`}><span className="timeline-step-mark"><Check size={11} /></span><div><b>{event.label}</b><small>{event.detail} · {new Date(event.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small></div></div>)}</div>{liveOrder.shortages?.filter(shortage => shortage.status === 'pending').map(shortage => <div className="retailer-substitution-review" key={shortage.id}><div><b>Supplier needs your decision · {shortage.originalItem.product}</b><p>{shortage.availableQuantity} of {shortage.originalItem.quantity} {shortage.originalItem.unit} available{shortage.substitute ? ` · substitute: ${shortage.substitute.brand} ${shortage.substitute.product} (${shortage.substitute.pack}) at ${formatINR(shortage.substitute.unitPrice)}` : ''}</p><small>{shortage.note}</small></div><div><button className="button button-secondary" disabled={updating || !shortage.substitute} onClick={() => decideSubstitution(shortage.id, true)}>Approve substitute</button><button className="button button-quiet" disabled={updating} onClick={() => decideSubstitution(shortage.id, false)}>Decline</button></div></div>)}{liveOrder.invoice && <div className="retailer-order-document"><b>Supplier invoice {liveOrder.invoice.invoiceNumber}</b><span>GSTIN {liveOrder.invoice.gstin} · <a href={liveOrder.invoice.fileData} download={liveOrder.invoice.fileName}>{liveOrder.invoice.fileName}</a></span></div>}{liveOrder.chosenSupplier && liveOrder.payment && <div className="retailer-payment-card"><div className="retailer-payment-heading"><div><b>Payment to {liveOrder.chosenSupplier.name}</b><span>{liveOrder.payment.paidAmount == null ? 'No payment amount recorded' : `${formatINR(liveOrder.payment.paidAmount)} recorded`}{liveOrder.payment.dueDate ? ` · Due ${new Date(`${liveOrder.payment.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}</span></div><span className="retailer-payment-balance">Balance {formatINR(Math.max(0, (liveOrder.quotes.find(quote => quote.id === liveOrder.chosenSupplier.slug)?.total || 0) - (liveOrder.payment.paidAmount || 0)))}</span></div>{Math.max(0, (liveOrder.quotes.find(quote => quote.id === liveOrder.chosenSupplier.slug)?.total || 0) - (liveOrder.payment.paidAmount || 0)) > 0 && <DirectUpiPayment payment={liveOrder.payment} supplierName={liveOrder.chosenSupplier.name} amount={Math.max(0, (liveOrder.quotes.find(quote => quote.id === liveOrder.chosenSupplier.slug)?.total || 0) - (liveOrder.payment.paidAmount || 0))} reference={liveOrder.reference} />}</div>}{liveOrder.deliveryProof && <div className="retailer-order-document"><b>Delivery proof recorded ({liveOrder.deliveryProof.type})</b>{liveOrder.deliveryProof.type === 'photo' && liveOrder.deliveryProof.value.startsWith('data:image/') ? <img className="delivery-proof-image" src={liveOrder.deliveryProof.value} alt={liveOrder.deliveryProof.fileName || 'Delivery proof'} /> : <span>{liveOrder.deliveryProof.value}</span>}</div>}{['ready_for_pickup', 'delivered'].includes(liveOrder.status) && <button className="button button-secondary" disabled={updating} onClick={confirmReceived}>{updating ? 'Updating…' : 'Confirm I received the goods'} <Check size={14} /></button>}{error && <p role="alert" className="form-error">{error}</p>}</section>}
    {!showOrders && activeOrder && liveOrder.invoice?.matching && <InvoiceMatchSummary invoice={liveOrder.invoice} />}
    {!showOrders && activeOrder && liveOrder.chosenSupplier && ['delivered', 'received'].includes(liveOrder.status) && <RetailerTrustActions order={liveOrder} retailerReviews={state?.retailerReviews} orderDisputes={state?.orderDisputes} refresh={refresh} />}
    <section className="panel orders-panel"><div className="panel-heading"><div><h2>{showOrders ? 'All orders' : 'Recent orders'}</h2><p>{showOrders ? 'A quick view of your purchasing activity.' : 'Track quotes, approvals, and supplier updates.'}</p></div>{!showOrders && <Link to="/app/orders" className="inline-link">View all <ArrowRight size={14} /></Link>}</div><div className="table-scroll"><table className="orders-table"><thead><tr><th>ORDER</th><th>ITEMS</th><th>SUPPLIERS</th><th>EST. TOTAL</th><th>STATUS</th><th /></tr></thead><tbody>{displayedOrders.map(order => <tr key={order.orderId}><td><b>{order.id}</b><small>{order.date}</small></td><td>{order.items}</td><td>{order.suppliers} suppliers</td><td className="value-cell">{order.value}</td><td><StatusBadge status={order.status} /></td><td><Link to={`/app/rfq/${order.orderId}`} className="table-arrow" aria-label={`View ${order.id}`}><ArrowRight size={16} /></Link></td></tr>)}</tbody></table></div><div className="orders-mobile">{displayedOrders.map(order => <Link to={`/app/rfq/${order.orderId}`} className="mobile-order-card" key={order.orderId}><div><b>{order.id}</b><StatusBadge status={order.status} /></div><p>{order.items}</p><div><small>{order.date} · {order.suppliers} suppliers</small><strong>{order.value}</strong></div></Link>)}</div>{!displayedOrders.length && <div className="empty-state">Your orders will show up here.</div>}</section>
    {!showOrders && <div className="dashboard-bottom"><section className="panel quick-start"><span className="quick-icon"><Sparkles size={18} /></span><div><b>Your next order, made easier</b><p>Send one message. We’ll help turn it into a clear comparison.</p></div><Link to="/app/new-order" className="button button-secondary">Create an order <ArrowRight size={15} /></Link></section><div className="trust-note"><span><IndianRupee size={16} /></span>OrderBridge doesn’t handle payments, stock, or deliveries. You approve every order directly with your supplier.</div></div>}
  </div>
}

function InvoiceMatchSummary({ invoice }) {
  const mismatches = invoice.matching.filter(line => !line.matches)
  return <section className={`retailer-invoice-match ${mismatches.length ? 'has-mismatch' : ''}`} role={mismatches.length ? 'alert' : 'status'}>
    <div><b>{mismatches.length ? 'Check invoice against this order' : 'Invoice lines match this order'}</b><span>Invoice {invoice.invoiceNumber} · supplier-entered line details checked against accepted prices and dispatch quantities.</span></div>
    {mismatches.length > 0 && <ul>{mismatches.map(line => <li key={line.itemIndex}>{line.expected.description}: {line.mismatches.map(value => value === 'unit_price' ? 'unit price' : value).join(' and ')} mismatch. Expected {line.expected.quantity} at {formatINR(line.expected.unitPrice)} each; invoiced {line.invoiced.quantity} at {formatINR(line.invoiced.unitPrice)} each.</li>)}</ul>}
  </section>
}
