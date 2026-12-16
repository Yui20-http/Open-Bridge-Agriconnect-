import { useMemo, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, BadgeCheck, Check, Clock3, Info, MessageSquare, PackageCheck, RefreshCw, Split, Truck, WalletCards } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { PageHeading, StatusBadge } from '../components/Shared'
import { formatINR } from '../data/mockData'
import { useDemoState } from '../hooks/useDemoState'
import { apiClient } from '../api/client'
import './QuoteComparison.css'

const views = ['Lowest cost', 'Fastest delivery', 'Preferred supplier']
const reasons = {
  'Lowest cost': 'Lowest landed total across the confirmed quotes, with all charges included.',
  'Fastest delivery': 'Fastest confirmed delivery, so you can restock sooner.',
  'Preferred supplier': 'A supplier you already trust, with a confirmed quote and clear terms.',
}

export default function QuoteComparison() {
  const { id } = useParams()
  const [view, setView] = useState(views[0])
  const { state, error, refresh } = useDemoState()
  const liveOrder = state?.orders ? state.orders.find(order => order.id === id) : state?.order
  const items = liveOrder?.items || []
  const quotes = useMemo(() => {
    if (!liveOrder) return []
    return liveOrder.suppliers.map(supplier => {
      const current = liveOrder.quotes.find(quote => quote.id === supplier.slug)
      if (current) return current
      return {
        id: supplier.slug,
        supplier,
        confirmed: false,
        quoteTime: 'Awaiting supplier response',
        delivery: 'Awaiting quote',
        valid: 'Awaiting quote',
      }
    })
  }, [liveOrder])
  const confirmedQuotes = quotes.filter(quote => quote.confirmed)
  const recommended = confirmedQuotes.length
    ? view === views[0]
      ? confirmedQuotes.reduce((best, quote) => quote.total < best.total ? quote : best, confirmedQuotes[0])
      : view === views[1]
        ? confirmedQuotes.reduce((best, quote) => quote.days < best.days ? quote : best, confirmedQuotes[0])
        : confirmedQuotes.find(quote => quote.id === 'sharma') || confirmedQuotes[0]
    : null
  const lowestConfirmed = confirmedQuotes.length ? Math.min(...confirmedQuotes.map(quote => quote.total)) : null
  const [refreshing, setRefreshing] = useState(false)
  const [counterOpen, setCounterOpen] = useState({})
  const [counterPrices, setCounterPrices] = useState({})
  const [counterSaving, setCounterSaving] = useState(false)
  const [counterMessage, setCounterMessage] = useState('')
  const [counterError, setCounterError] = useState('')

  async function sendCounterOffer(quote) {
    setCounterSaving(true)
    setCounterError('')
    setCounterMessage('')
    try {
      await apiClient.demo.createCounterOffer(liveOrder.id, quote.id, {
        prices: items.map((item, index) => Number(counterPrices[quote.id]?.[index] ?? quote.prices[index])),
      })
      setCounterMessage(`Counter-offer sent to ${quote.supplier.name}. They will review it before any order is approved.`)
      setCounterOpen(current => ({ ...current, [quote.id]: false }))
      await refresh()
    } catch (offerError) {
      setCounterError(offerError.message)
    } finally {
      setCounterSaving(false)
    }
  }

  async function refreshNow() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
  }

  if (!items.length) return <div className="comparison-page"><PageHeading eyebrow="QUOTE COMPARISON" title="No order to compare yet" description="Create an order and choose which of your suppliers should receive the request." action={<Link to="/app/new-order" className="button button-primary">Create an order <ArrowRight size={15} /></Link>} />{error && <p role="alert" className="form-error">{error}</p>}</div>

  return <div className="comparison-page">
    <div className="back-link-row"><Link to="/app" className="back-link"><ArrowLeft size={15} /> Back to dashboard</Link><span>RFQ-{id?.toUpperCase()} · <span className="muted-text">Your order</span></span></div>
    <PageHeading eyebrow={`YOUR ORDER · ${items.length} ITEMS`} title="Compare supplier quotes" description="All the costs, side by side. Review your options and choose what works for your shop." action={<button className="button button-secondary" onClick={() => window.print()}><ArrowDown size={15} /> Export comparison</button>} />
    <section className="compare-summary"><div className="summary-order-mark"><PackageCheck size={19} /></div><div className="summary-order-copy"><b>{liveOrder.retailerName || 'Your order'}</b><span>{quotes.length} suppliers requested · {confirmedQuotes.length} quotes received</span></div><div className="summary-value"><small>LOWEST CONFIRMED TOTAL</small><b>{lowestConfirmed === null ? 'Awaiting quotes' : formatINR(lowestConfirmed)}</b></div></section>
    {error && <div role="alert" className="live-refresh-error">{error}</div>}
    <div className="compare-controls"><div className="view-tabs" role="tablist" aria-label="Recommendation view">{views.map(item => <button key={item} role="tab" aria-selected={view === item} className={view === item ? 'selected' : ''} onClick={() => setView(item)}>{item === 'Lowest cost' ? <ArrowDown size={14} /> : item === 'Fastest delivery' ? <Truck size={14} /> : <BadgeCheck size={14} />}{item}</button>)}</div><span className="last-updated"><Clock3 size={14} /> {liveOrder?.timeline?.at(-1) ? `Updated ${new Date(liveOrder.timeline.at(-1).at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : 'No updates yet'} <button aria-label="Refresh quotes" onClick={refreshNow} disabled={refreshing}><RefreshCw size={13} className={refreshing ? 'refresh-rotating' : ''} /></button></span></div>
    <div className="comparison-table-wrap"><table className="comparison-table"><thead><tr><th className="product-column">PRODUCT <span>· {items.length} ITEMS</span></th>{quotes.map(quote => <th key={quote.id}><span className={`supplier-dot ${quote.supplier.color}-dot`}>{quote.supplier.initials}</span><span className="supplier-th-name">{quote.supplier.name}<small>{quote.supplier.location}</small></span></th>)}</tr></thead><tbody>{items.map((product, index) => <tr key={product.id || index}><td className="compare-product"><b>{product.brand} {product.product}</b><small>{product.pack} · Qty {product.quantity} {product.unit}</small></td>{quotes.map(quote => {
      const line = quote.lineDetails?.[index]
      return <td key={quote.id}><div className="price-cell">{quote.confirmed ? formatINR(quote.prices[index]) : '—'}{quote.confirmed && <small>per {product.unit}</small>}</div><div className="moq-cell">{quote.confirmed ? `MOQ: ${quote.moq[index]}` : 'Quote requested'}</div>{quote.confirmed && line && <small className={`quote-line-stock quote-line-stock-${line.stockStatus}`}>{line.stockStatus === 'available' ? `Available · ${line.availableQuantity}` : line.stockStatus === 'partial' ? `Partial · ${line.availableQuantity}` : 'Unavailable'}</small>}{line?.deliveryDate && <small className="quote-line-delivery">Delivery · {new Date(line.deliveryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>}{index === 0 && <div className={`delivery-cell ${quote.confirmed ? '' : 'pending-cell'}`}><Truck size={12} />{quote.delivery}</div>}</td>
    })}</tr>)}</tbody></table></div>
    <div className="quote-cards-heading"><div><h2>What you’ll actually pay</h2><p>Includes all quoted charges, so you can compare the full picture.</p></div><span><Info size={14} /> Taxes and supplier terms shown as quoted.</span></div>
    <div className="quote-card-grid">{quotes.map(quote => <article key={quote.id} className={`quote-card ${quote.id === recommended?.id ? 'quote-recommended' : ''} ${!quote.confirmed ? 'quote-pending' : ''}`}><div className="quote-card-top"><div className={`supplier-dot ${quote.supplier.color}-dot`}>{quote.supplier.initials}</div><div><b>{quote.supplier.name}</b><small>{quote.supplier.location}</small></div>{quote.id === recommended?.id && <span className="recommended-badge"><Check size={12} /> Recommended</span>}</div><div className={`quote-status ${quote.confirmed ? 'confirmed' : 'waiting'}`}><span />{quote.confirmed ? 'Supplier confirmed' : liveOrder?.supplierResponses?.[quote.id]?.status === 'rejected' ? 'Supplier declined' : 'Awaiting confirmation'}<small>{quote.quoteTime}</small></div>{quote.id === recommended?.id && <div className="recommendation-reason"><BadgeCheck size={14} />{reasons[view]}</div>}<div className="cost-breakdown"><div><span>Items total</span><b>{quote.confirmed ? formatINR(quote.itemTotal) : '—'}</b></div><div><span>Freight</span><b>{quote.confirmed ? (quote.freight ? formatINR(quote.freight) : 'Free') : '—'}</b></div><div><span>GST</span><b>{quote.confirmed ? formatINR(quote.gst) : '—'}</b></div><div><span>Discount</span><b className="discount-value">{quote.confirmed ? `−${formatINR(quote.discount)}` : '—'}</b></div></div><div className="landed-total"><span>TOTAL LANDED COST</span><b>{quote.confirmed ? formatINR(quote.total) : 'Awaiting quote'}</b></div><div className="quote-meta"><div><Truck size={14} /><span>Delivery<small>{quote.delivery}</small></span></div><div><WalletCards size={14} /><span>Payment terms<small>{quote.confirmed ? quote.terms : 'Awaiting quote'}</small></span></div></div><div className="quote-validity">{quote.confirmed ? `Quote valid until ${quote.valid}` : 'Final price subject to confirmation'}</div>
      {quote.confirmed && !liveOrder?.chosenSupplierSlug && <div className="retailer-counter">
        {quote.counterOffer?.status === 'pending'
          ? <p role="status">Your counter-offer is with this supplier.</p>
          : <button className="button button-secondary" disabled={!liveOrder} onClick={() => setCounterOpen(current => ({ ...current, [quote.id]: !current[quote.id] }))}><MessageSquare size={14} /> {counterOpen[quote.id] ? 'Close counter-offer' : 'Counter this quote'}</button>}
        {counterOpen[quote.id] && <div className="retailer-counter-form"><b>Propose a unit price</b><p>The supplier decides whether to accept or reply with its saved floor price.</p>{items.map((item, index) => <label key={item.id || index}>{item.brand} {item.product}<input aria-label={`Counter price for ${item.brand} ${item.product}`} type="number" min="0" step="0.01" value={counterPrices[quote.id]?.[index] ?? quote.prices[index]} onChange={event => setCounterPrices(current => ({ ...current, [quote.id]: { ...current[quote.id], [index]: event.target.value } }))} /></label>)}<button className="button button-primary" disabled={counterSaving} onClick={() => sendCounterOffer(quote)}>{counterSaving ? 'Sending…' : 'Send counter-offer'}</button></div>}
      </div>}
      </article>)}</div>
    {counterMessage && <p className="counter-feedback" role="status">{counterMessage}</p>}{counterError && <p className="counter-feedback counter-feedback-error" role="alert">{counterError}</p>}
    {recommended && <section className="split-card"><div className="split-icon"><Split size={19} /></div><div className="split-copy"><span className="eyebrow">ANOTHER WAY TO BUY</span><h3>Split across suppliers?</h3><p>Compare the quote per line and consider MOQs and extra trips before deciding. OrderBridge never silently selects a supplier for you.</p></div><button className="button button-secondary" onClick={() => setView(views[0])}>Review lowest total <ArrowRight size={15} /></button></section>}
    {liveOrder?.timeline?.length > 0 && <section className="comparison-timeline"><div><h2>Order activity</h2><p>Updates from you and your suppliers.</p></div><div className="timeline-steps">{liveOrder.timeline.slice(-4).map((event, index) => <div className="timeline-step" key={`${event.status}-${index}`}><span className="timeline-step-mark"><Check size={11} /></span><div><b>{event.label}</b><small>{event.detail} · {new Date(event.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small></div></div>)}</div></section>}
    <div className="approval-footer"><div className="approval-trust"><span><BadgeCheck size={16} /></span><div><b>Your call, always.</b><small>Nothing is ordered unless you approve it.</small></div></div>{recommended ? <Link to={`/app/approve/${liveOrder.id}?supplier=${encodeURIComponent(recommended.id)}`} className="button button-primary button-large">Review and approve order <ArrowRight size={17} /></Link> : <StatusBadge status="Awaiting quotes" />}</div>
  </div>
}
