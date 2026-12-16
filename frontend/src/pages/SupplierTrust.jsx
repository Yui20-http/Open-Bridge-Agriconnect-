import { useMemo, useState } from 'react'
import { BadgeCheck, Camera, Check, Clock3, MessageSquareText, PackageCheck, ShieldAlert, ShieldCheck, Star, TrendingUp } from 'lucide-react'
import { apiClient } from '../api/client'
import './SupplierTrust.css'

const completedStatuses = ['delivered', 'received']
const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'
const responseLabel = value => {
  if (!Number.isFinite(value) || value < 0) return '—'
  if (value < 60) return `${Math.round(value)} min`
  if (value < 24 * 60) return `${Math.round(value / 60)} hr`
  return `${Math.round(value / 1440)} days`
}

export default function SupplierTrust({ supplier, order, products, retailerReviews = [], orderDisputes = [], refresh }) {
  const [replyDrafts, setReplyDrafts] = useState({})
  const [resolutionDrafts, setResolutionDrafts] = useState({})
  const [creditDrafts, setCreditDrafts] = useState({})
  const [photoProofs, setPhotoProofs] = useState({})
  const [savingKey, setSavingKey] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const supplierSlug = supplier?.slug
  const quote = order?.quotes?.find(item => item.id === supplierSlug)
  const isWinningSupplier = order?.chosenSupplierSlug === supplierSlug
  const completed = Boolean(isWinningSupplier && completedStatuses.includes(order?.status))
  const deliveryEvent = isWinningSupplier && [...(order?.timeline || [])].reverse().find(event => ['delivered', 'received'].includes(event.status))
  const expectedDate = order?.deliveryAddress?.deliveryDate
  const onTime = completed && expectedDate && deliveryEvent
    ? new Date(deliveryEvent.at).getTime() <= new Date(`${expectedDate}T23:59:59`).getTime()
    : null
  const quoteResponseMinutes = quote && order?.createdAt
    ? (Date.parse(quote.quotedAt) - Date.parse(order.createdAt)) / 60000
    : null
  const responseTime = Number.isFinite(quoteResponseMinutes) && quoteResponseMinutes >= 0 ? quoteResponseMinutes : null
  const supplierReviews = useMemo(() => retailerReviews.filter(review => review.supplierSlug === supplierSlug), [retailerReviews, supplierSlug])
  const supplierDisputes = useMemo(() => orderDisputes.filter(dispute => dispute.supplierSlug === supplierSlug), [orderDisputes, supplierSlug])
  const deliveryCount = completed ? 1 : 0
  const requestedUnits = (order?.items || []).reduce((total, item) => total + Number(item.quantity || 0), 0)
  const packedUnits = (order?.fulfilledQuantities || []).reduce((total, quantity) => total + Number(quantity || 0), 0)
  const fillRate = completed && requestedUnits > 0 && order?.fulfilledQuantities?.length === order.items.length
    ? Math.round((packedUnits / requestedUnits) * 100)
    : null
  const disputedOrderCount = new Set(supplierDisputes.map(dispute => dispute.orderId)).size
  const disputeRate = deliveryCount ? Math.round((disputedOrderCount / deliveryCount) * 100) : null
  const supplierPriceHistoryAvailable = (products || []).some(product =>
    (product.priceHistory || []).some(entry => entry.source !== 'seed'),
  )
  const verified = supplier?.verificationStatus === 'verified'
  const fastResponder = responseTime != null && responseTime <= 240 && Boolean(quote)
  const hasEnoughDeliveryHistory = deliveryCount >= 3
  const onTimeBadge = hasEnoughDeliveryHistory && onTime === true
  const avgRating = supplierReviews.length
    ? supplierReviews.reduce((sum, review) => sum + review.rating, 0) / supplierReviews.length
    : null

  async function runAction(key, action, success) {
    setSavingKey(key)
    setError('')
    setNotice('')
    try {
      await action()
      await refresh()
      setNotice(success)
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setSavingKey('')
    }
  }

  function reply(review) {
    const text = replyDrafts[review.id] || review.reply || ''
    return runAction(`review-${review.id}`, () => apiClient.demo.replyToRetailerReview(supplierSlug, review.id, text), 'Your reply has been shared with the retailer.')
  }

  function respondToDispute(dispute, status) {
    const message = resolutionDrafts[dispute.id] || ''
    const creditAmount = Number(creditDrafts[dispute.id])
    return runAction(
      `dispute-${dispute.id}`,
      () => apiClient.demo.updateDispute(supplierSlug, dispute.id, { status, message, ...(status === 'credit_offered' ? { creditAmount } : {}) }),
      status === 'in_review' ? 'Dispute moved to review.' : status === 'accepted' ? 'Claim accepted and logged.' : status === 'credit_offered' ? 'Credit note offer shared with retailer.' : 'Claim rejected with reason.',
    )
  }

  async function loadPhotoProof(dispute) {
    if (photoProofs[dispute.id]) {
      setPhotoProofs(current => {
        const next = { ...current }
        delete next[dispute.id]
        return next
      })
      return
    }
    setError('')
    try {
      const proof = await apiClient.demo.disputePhoto(supplierSlug, dispute.id)
      setPhotoProofs(current => ({ ...current, [dispute.id]: proof.dataUrl }))
    } catch (actionError) {
      setError(actionError.message)
    }
  }

  return <section className="supplier-trust" aria-labelledby="supplier-trust-title">
    <header className="supplier-trust-heading">
      <div><span className="eyebrow"><ShieldCheck size={13} /> TRUST &amp; REPUTATION</span><h2 id="supplier-trust-title">Build confidence with every fulfilled order.</h2><p>Performance indicators use available order records; untracked history is shown as unavailable.</p></div>
      <span className="trust-sample-label">Current demo records</span>
    </header>

    {error && <p className="trust-message trust-message-error" role="alert">{error}</p>}
    {notice && <p className="trust-message" role="status"><Check size={14} /> {notice}</p>}

    <section className="trust-section" aria-label="Supplier trust scorecard">
      <div className="trust-section-heading"><div><span className="eyebrow">SUPPLIER SCORECARD</span><h3>Performance at a glance</h3></div><BadgeCheck size={18} /></div>
      <div className="trust-metric-grid">
        <TrustMetric icon={PackageCheck} label="On-time delivery" value={onTime == null ? '—' : `${onTime ? 100 : 0}%`} detail={onTime == null ? 'No confirmed delivery date and outcome' : 'Current completed order'} />
        <TrustMetric icon={PackageCheck} label="Fill rate" value={fillRate == null ? '—' : `${fillRate}%`} detail={fillRate == null ? 'Packed quantities are not recorded' : order.status === 'received' ? 'Supplier-reported; retailer confirmed receipt' : 'Supplier-reported; awaiting retailer receipt'} />
        <TrustMetric icon={Clock3} label="Quote response" value={responseLabel(responseTime)} detail={quote ? 'Based on the current RFQ' : 'No quote response recorded'} />
        <TrustMetric icon={TrendingUp} label="Price stability" value="—" detail={supplierPriceHistoryAvailable ? 'Supplier-specific quote history is not available' : 'No supplier-specific price history yet'} />
        <TrustMetric icon={ShieldAlert} label="Dispute rate" value={disputeRate == null ? '—' : `${disputeRate}%`} detail={disputeRate == null ? 'No completed delivery to compare' : `${disputedOrderCount} disputed of ${deliveryCount} completed`} />
        <TrustMetric icon={Star} label="Retailer rating" value={avgRating == null ? '—' : `${avgRating.toFixed(1)} / 5`} detail={`${supplierReviews.length} delivery-linked rating${supplierReviews.length === 1 ? '' : 's'}`} />
      </div>
      <p className="trust-footnote">Historical order counts and supplier-specific price history are not available in this demo. Fill rate uses quantities the supplier records at dispatch and is labelled as supplier-reported.</p>
    </section>

    <section className="trust-section">
      <div className="trust-section-heading"><div><span className="eyebrow">REPUTATION BADGES</span><h3>Earned from records, not self-claims</h3></div><BadgeCheck size={18} /></div>
      <div className="trust-badge-list">
        <Badge status={verified} title="Verified supplier" detail={verified ? 'Verification recorded' : 'Business verification is not connected yet'} />
        <Badge status={fastResponder} title="Fast responder" detail={fastResponder ? `Current quote replied in ${responseLabel(responseTime)}` : 'Requires a qualifying quote response'} />
        <Badge status={onTimeBadge} title="On-time delivery" detail={onTimeBadge ? 'Earned from delivery records' : 'Requires at least 3 confirmed deliveries with due dates'} />
      </div>
    </section>

    <section className="trust-section">
      <div className="trust-section-heading"><div><span className="eyebrow">RETAILER FEEDBACK</span><h3>Ratings after delivery</h3><p>Retailers can leave one rating after delivery; reply publicly and professionally.</p></div><MessageSquareText size={18} /></div>
      {supplierReviews.length ? <div className="trust-review-list">{supplierReviews.map(review => <article className="trust-review-card" key={review.id}>
        <div className="trust-review-top"><div><b>{review.retailerName}</b><small>{review.orderReference} · {dateTime(review.createdAt)}</small></div><span className="trust-rating"><Star size={14} fill="currentColor" /> {review.rating}/5</span></div>
        <p>{review.comment || 'No written comment.'}</p>
        {review.reply && <div className="trust-reply"><b>Your reply · {dateTime(review.repliedAt)}</b><p>{review.reply}</p></div>}
        <label className="trust-field">Your reply<textarea rows="2" maxLength="500" value={replyDrafts[review.id] ?? review.reply ?? ''} onChange={event => setReplyDrafts(current => ({ ...current, [review.id]: event.target.value }))} placeholder="Thank the retailer or address their feedback" /></label>
        <button className="button button-secondary" disabled={savingKey === `review-${review.id}`} onClick={() => reply(review)}>{savingKey === `review-${review.id}` ? 'Saving…' : review.reply ? 'Update reply' : 'Reply to rating'}</button>
      </article>)}</div> : <div className="trust-empty" role="status">No retailer ratings yet. Ratings become available after delivery is confirmed.</div>}
    </section>

    <section className="trust-section">
      <div className="trust-section-heading"><div><span className="eyebrow">DISPUTE INBOX</span><h3>Issues and resolution history</h3><p>Review retailer evidence, add an update, and keep each resolution step recorded.</p></div><ShieldAlert size={18} /></div>
      {supplierDisputes.length ? <div className="trust-dispute-list">{supplierDisputes.map(dispute => <article className="trust-dispute-card" key={dispute.id}>
        <div className="trust-review-top"><div><b>{dispute.category.replaceAll('_', ' ')} · {dispute.orderReference}</b><small>{dispute.retailerName} · Opened {dateTime(dispute.createdAt)}</small></div><span className={`trust-dispute-status trust-status-${dispute.status}`}>{dispute.status.replaceAll('_', ' ')}</span></div>
        {dispute.item && <div className="trust-dispute-line"><b>Order line</b><span>{dispute.item.brand} {dispute.item.product} · ordered {dispute.item.quantity} {dispute.item.unit}{dispute.claimedQuantity != null ? ` · claimed ${dispute.claimedQuantity}` : ''}</span></div>}
        <p>{dispute.description}</p>
        {dispute.photoProof && <div className="trust-photo-proof"><button type="button" className="trust-photo-button" onClick={() => loadPhotoProof(dispute)}><Camera size={14} /> {photoProofs[dispute.id] ? 'Hide photo proof' : `View photo proof · ${dispute.photoProof.fileName}`}</button>{photoProofs[dispute.id] && <img src={photoProofs[dispute.id]} alt={`Photo proof for ${dispute.orderReference}`} />}</div>}
        <div className="trust-resolution-log"><b>Resolution log</b>{dispute.resolutionLog.map((event, index) => <div key={`${event.at}-${index}`}><i /><span><strong>{event.status.replaceAll('_', ' ')}</strong><small>{event.message} · {event.actor} · {dateTime(event.at)}</small></span></div>)}</div>
        {dispute.supplierResponse && <div className="trust-dispute-response"><b>Supplier response · {dispute.supplierResponse.action.replaceAll('_', ' ')}</b><span>{dispute.supplierResponse.reason}</span>{dispute.supplierResponse.creditAmount != null && <strong>Credit note offer: Rs {Number(dispute.supplierResponse.creditAmount).toLocaleString('en-IN')}</strong>}</div>}
        {!['resolved', 'accepted', 'credit_offered', 'rejected'].includes(dispute.status) && <>
          <label className="trust-field">Response reason (required)<textarea rows="2" maxLength="500" minLength="3" value={resolutionDrafts[dispute.id] || ''} onChange={event => setResolutionDrafts(current => ({ ...current, [dispute.id]: event.target.value }))} placeholder="Explain what you checked and your decision" /></label>
          <label className="trust-field">Credit note amount (Rs)<input className="trust-credit-input" type="number" min="0.01" step="0.01" max={order?.quotes?.find(item => item.id === supplierSlug)?.total || 0} value={creditDrafts[dispute.id] || ''} onChange={event => setCreditDrafts(current => ({ ...current, [dispute.id]: event.target.value }))} placeholder="Only needed when offering credit" /></label>
          <div className="trust-dispute-actions">
            <button className="button button-secondary" disabled={savingKey === `dispute-${dispute.id}`} onClick={() => respondToDispute(dispute, 'in_review')}>Mark in review</button>
            <button className="button button-secondary" disabled={savingKey === `dispute-${dispute.id}`} onClick={() => respondToDispute(dispute, 'accepted')}>Accept claim</button>
            <button className="button button-secondary" disabled={savingKey === `dispute-${dispute.id}`} onClick={() => respondToDispute(dispute, 'credit_offered')}>Offer credit note</button>
            <button className="button button-quiet" disabled={savingKey === `dispute-${dispute.id}`} onClick={() => respondToDispute(dispute, 'rejected')}>Reject claim</button>
          </div>
        </>}
      </article>)}</div> : <div className="trust-empty" role="status">No disputes have been reported for this supplier.</div>}
    </section>
  </section>
}

function TrustMetric({ icon: Icon, label, value, detail }) {
  return <article className="trust-metric"><span><Icon size={16} /></span><div><small>{label}</small><b>{value}</b><p>{detail}</p></div></article>
}

function Badge({ status, title, detail }) {
  return <article className={`trust-badge ${status ? 'earned' : ''}`}><span><BadgeCheck size={17} /></span><div><b>{title}</b><small>{status ? 'Earned' : 'Not yet earned'}</small><p>{detail}</p></div></article>
}
