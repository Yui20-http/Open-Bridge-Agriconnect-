import { Activity, ArrowUpRight, BarChart3, Clock3, Info, MessageCircle, Package, PackageX, ShieldCheck, Target, TrendingUp } from 'lucide-react'
import { formatINR } from '../data/mockData'
import './SupplierAnalytics.css'

const completedStatuses = ['approved', 'confirmed', 'preparing', 'ready_for_pickup', 'received', 'packed', 'dispatched', 'delivered']
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

function isWithinLastWeek(value, now) {
  const timestamp = Date.parse(value || '')
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp < WEEK_MS
}

function formatResponseTime(start, end) {
  const duration = Date.parse(end || '') - Date.parse(start || '')
  if (!Number.isFinite(duration) || duration < 0) return '—'
  const minutes = Math.round(duration / 60000)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 48) return `${hours} hr`
  return `${Math.round(hours / 24)} days`
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export default function SupplierAnalytics({ supplier, catalogue, order }) {
  const now = Date.now()
  const supplierSlug = supplier?.slug
  const quote = order?.quotes?.find(item => item.id === supplierSlug)
  const response = order?.supplierResponses?.[supplierSlug]
  const approved = order?.chosenSupplierSlug === supplierSlug && completedStatuses.includes(order?.status)
  const approvalEvent = approved
    ? [...(order?.timeline || [])].reverse().find(event => event.status === 'approved' && event.supplierSlug === supplierSlug)
    : null
  const approvedThisWeek = approved && isWithinLastWeek(approvalEvent?.at, now)
  const supplierQuoteThisWeek = Boolean(quote && isWithinLastWeek(quote.quotedAt, now))
  const responseTime = quote ? formatResponseTime(order?.createdAt, quote.quotedAt) : '—'
  const salesLines = approved
    ? (order?.items || []).map((item, index) => ({
      key: `${item.brand}-${item.product}-${index}`,
      brand: item.brand || 'Unspecified brand',
      product: item.product || 'Unspecified product',
      quantity: Number(item.quantity) || 0,
      unit: item.unit || 'units',
      amount: (Number(quote?.prices?.[index]) || 0) * (Number(item.quantity) || 0),
    }))
    : []
  const salesTotal = salesLines.reduce((total, item) => total + item.amount, 0)
  const activeStock = (catalogue || []).filter(item => item.inStock && Number(item.stock) > 0)
  const stockForReview = (catalogue || []).filter(item => !item.inStock || Number(item.stock) < 35)
  const peerQuotes = (order?.quotes || []).filter(item => item.id !== supplierSlug && item.confirmed)
  const hasPrivatePriceBenchmark = Boolean(quote && peerQuotes.length >= 3 && order?.items?.length)
  const comparablePricePositions = hasPrivatePriceBenchmark
    ? order.items.map((_item, index) => {
      const peerPrices = peerQuotes.map(item => Number(item.prices?.[index])).filter(price => Number.isFinite(price) && price > 0)
      const ownPrice = Number(quote.prices?.[index])
      return peerPrices.length >= 3 && Number.isFinite(ownPrice) && ownPrice > 0
        ? ((ownPrice - median(peerPrices)) / median(peerPrices)) * 100
        : null
    }).filter(position => position !== null)
    : []
  const pricePosition = comparablePricePositions.length
    ? comparablePricePositions.reduce((total, position) => total + position, 0) / comparablePricePositions.length
    : null
  const decidedQuotes = order?.chosenSupplierSlug && completedStatuses.includes(order.status)
    ? (order.quotes || []).length
    : 0
  const wonQuotes = decidedQuotes && approved ? 1 : 0
  const winRate = decidedQuotes ? Math.round((wonQuotes / decidedQuotes) * 100) : null
  const lostQuoteCount = decidedQuotes ? Math.max(0, decidedQuotes - wonQuotes) : 0
  const weeklySales = approvedThisWeek ? salesTotal : 0
  const weeklySummary = [
    'OrderBridge supplier weekly snapshot',
    `${supplierQuoteThisWeek ? 1 : 0} quote${supplierQuoteThisWeek ? '' : 's'} sent in the last 7 days`,
    `Approved orders: ${approvedThisWeek ? 1 : 0}`,
    `Product subtotal from approved orders: ${formatINR(weeklySales)}`,
    'Demo data only; historical analytics are not connected.',
  ].join('\n')
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(weeklySummary)}`

  return <section className="supplier-analytics" aria-labelledby="supplier-analytics-title">
    <header className="supplier-analytics-heading">
      <div>
        <span className="eyebrow"><BarChart3 size={13} /> ANALYTICS &amp; INSIGHTS</span>
        <h2 id="supplier-analytics-title">Understand your business at a glance.</h2>
        <p>Supplier-side performance and sales insights, calculated only from records available in this demo.</p>
      </div>
      <span className="analytics-sample-tag"><Activity size={13} /> Current demo records</span>
    </header>

    <div className="analytics-notice" role="note">
      <Info size={15} />
      <span>There is no historical reporting database in this prototype. Current order metrics are a snapshot, not a trend or forecast.</span>
    </div>

    <div className="analytics-metrics" aria-label="Supplier analytics summary">
      <Metric icon={Package} label="Approved orders" value={approved ? '1' : '0'} detail="Current shared order only" tone="blue" />
      <Metric icon={Target} label="Quote win rate" value={winRate == null ? '—' : `${winRate}%`} detail={decidedQuotes ? `${wonQuotes} won · ${lostQuoteCount} not selected` : 'No decided quotes yet'} tone="green" />
      <Metric icon={Clock3} label="Quote response time" value={responseTime} detail={quote ? 'Based on this RFQ' : 'No supplier quote recorded'} tone="purple" />
      <Metric icon={TrendingUp} label="Product sales" value={approved ? formatINR(salesTotal) : '—'} detail={approved ? 'Item subtotal; excludes freight and GST' : 'No approved order recorded'} tone="orange" />
    </div>

    <div className="analytics-content-grid">
      <section className="analytics-card analytics-sales-card">
        <div className="analytics-card-heading"><div><span className="eyebrow">SALES BREAKDOWN</span><h3>Sales by product and brand</h3></div><span className="analytics-icon"><BarChart3 size={16} /></span></div>
        {salesLines.length ? <div className="analytics-table-wrap"><table className="analytics-table"><thead><tr><th>Product</th><th>Quantity</th><th>Sales</th></tr></thead><tbody>
          {salesLines.map(line => <tr key={line.key}><td><b>{line.brand}</b><small>{line.product}</small></td><td>{line.quantity} {line.unit}</td><td>{formatINR(line.amount)}</td></tr>)}
        </tbody><tfoot><tr><th colSpan="2">Approved product subtotal</th><th>{formatINR(salesTotal)}</th></tr></tfoot></table></div> : <EmptyState>No approved sale is available to break down yet. Sales appear here after the retailer approves your quote.</EmptyState>}
        <div className="analytics-dimension-list">
          <div><span>Retailer</span><b>{approved ? order?.retailerName || 'Not provided' : 'No approved sale yet'}</b></div>
          <div><span>Delivery pincode</span><b>{approved ? order?.deliveryAddress?.pincode || 'Not provided' : 'No approved sale yet'}</b></div>
        </div>
      </section>

      <section className="analytics-card analytics-performance-card">
        <div className="analytics-card-heading"><div><span className="eyebrow">QUOTE PERFORMANCE</span><h3>Decisions and response</h3></div><span className="analytics-icon analytics-icon-green"><Target size={16} /></span></div>
        <div className="analytics-performance-row"><span>Your quotes sent in last 7 days</span><b>{supplierQuoteThisWeek ? '1' : '0'}</b></div>
        <div className="analytics-performance-row"><span>Current quote status</span><b>{quote ? approved ? 'Selected' : 'Awaiting decision' : response?.status === 'rejected' ? 'Declined' : 'No quote sent'}</b></div>
        <div className="analytics-performance-row"><span>Lost-quote reasons</span><b>{lostQuoteCount ? 'Not captured' : 'No lost quote recorded'}</b></div>
        <p className="analytics-muted-copy">“Price”, “delivery”, and “MOQ” feedback is not collected yet, so no reason is inferred from a declined request.</p>
      </section>

      <section className="analytics-card">
        <div className="analytics-card-heading"><div><span className="eyebrow">PRIVATE PRICE POSITION</span><h3>Compare without exposing suppliers</h3></div><span className="analytics-icon"><ShieldCheck size={16} /></span></div>
        {pricePosition == null
          ? <EmptyState>{quote ? 'A private benchmark is hidden until there are at least three other confirmed quotes for this request.' : 'Send a quote to begin measuring your price position.'}</EmptyState>
          : <p className="analytics-price-position">Your average unit-price position is <b>{Math.abs(pricePosition).toFixed(0)}%</b> {pricePosition > 0 ? 'above' : pricePosition < 0 ? 'below' : 'at'} the anonymous median for this request.</p>}
        <p className="analytics-muted-copy">Only an anonymised relative position is shown; competitor names and individual prices are never displayed here.</p>
      </section>

      <section className="analytics-card">
        <div className="analytics-card-heading"><div><span className="eyebrow">DEMAND &amp; STOCK</span><h3>Demand signals and stock to review</h3></div><span className="analytics-icon analytics-icon-orange"><PackageX size={16} /></span></div>
        <div className="analytics-performance-row"><span>Catalogue items in stock</span><b>{activeStock.length}</b></div>
        {stockForReview.length
          ? <div className="analytics-stock-list">{stockForReview.slice(0, 4).map(item => <div key={item.id}><span>{item.brand} {item.product}</span><b>{Number(item.stock) > 0 ? `${item.stock} left` : 'Out of stock'}</b></div>)}</div>
          : <p className="analytics-muted-copy">No low-stock or out-of-stock catalogue items need attention.</p>}
        <p className="analytics-muted-copy">Slow-moving stock and area-wide demand need multi-week sales history across retailers. Stock levels alone are not treated as sell-through data.</p>
      </section>

      <section className="analytics-card analytics-weekly-card">
        <div className="analytics-card-heading"><div><span className="eyebrow">WEEKLY SUMMARY</span><h3>Prepare a WhatsApp update</h3><p>A reviewable text draft for the last 7 days using only available records.</p></div><span className="analytics-icon analytics-icon-green"><MessageCircle size={16} /></span></div>
        <div className="analytics-summary-preview" aria-label="WhatsApp summary preview">{weeklySummary}</div>
        <a className="button button-secondary analytics-whatsapp-link" href={whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Open WhatsApp draft <ArrowUpRight size={14} /></a>
        <p className="analytics-muted-copy">WhatsApp opens with a draft only. Review it and choose whether to send; OrderBridge does not send automatically.</p>
      </section>
    </div>
  </section>
}

function Metric({ icon: Icon, label, value, detail, tone }) {
  return <article className={`analytics-metric analytics-metric-${tone}`}><span className="analytics-metric-icon"><Icon size={17} /></span><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>
}

function EmptyState({ children }) {
  return <div className="analytics-empty" role="status">{children}</div>
}
