import { useState } from 'react'
import { Camera, Check, ShieldAlert, Star } from 'lucide-react'
import { apiClient } from '../api/client'
import './RetailerTrustActions.css'

const dateTime = value => value ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

export default function RetailerTrustActions({ order, retailerReviews = [], orderDisputes = [], refresh }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [category, setCategory] = useState('damaged')
  const [itemIndex, setItemIndex] = useState('')
  const [claimedQuantity, setClaimedQuantity] = useState('')
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState(null)
  const [creditResponse, setCreditResponse] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const supplierSlug = order?.chosenSupplier?.slug
  const review = retailerReviews.find(item => item.orderId === order?.id && item.supplierSlug === supplierSlug)
  const dispute = orderDisputes.find(item => item.orderId === order?.id && item.supplierSlug === supplierSlug)

  async function submitReview(event) {
    event.preventDefault()
    if (!rating) {
      setError('Choose a rating from 1 to 5 stars.')
      return
    }
    await runAction(
      () => apiClient.demo.submitRetailerReview(order.id, { supplierSlug, rating, comment }),
      'Thanks. Your rating has been shared with the supplier.',
      () => { setRating(0); setComment('') },
    )
  }

  async function submitDispute(event) {
    event.preventDefault()
    await runAction(
      () => apiClient.demo.createDispute(order.id, {
        supplierSlug,
        category,
        description,
        photoProof: photo,
        ...(itemIndex !== '' ? { itemIndex: Number(itemIndex) } : {}),
        ...(claimedQuantity !== '' ? { claimedQuantity: Number(claimedQuantity) } : {}),
      }),
      'Your issue and evidence have been sent to the supplier.',
      () => { setDescription(''); setPhoto(null); setClaimedQuantity('') },
    )
  }

  async function runAction(action, successMessage, reset) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await action()
      await refresh()
      reset?.()
      setNotice(successMessage)
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setSaving(false)
    }
  }

  async function answerCreditOffer(accepted) {
    await runAction(
      () => apiClient.demo.respondToCreditOffer(order.id, dispute.id, supplierSlug, accepted, creditResponse),
      accepted ? 'Credit offer accepted and recorded.' : 'Credit offer declined; the supplier can continue reviewing the claim.',
      () => setCreditResponse(''),
    )
  }

  async function readPhoto(file) {
    setError('')
    if (!file) {
      setPhoto(null)
      return
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 150 * 1024) {
      setError('Choose a JPEG, PNG, or WebP photo smaller than 150 KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('The selected photo could not be read.')
        return
      }
      setPhoto({ fileName: file.name, dataUrl: reader.result })
    }
    reader.onerror = () => setError('The selected photo could not be read.')
    reader.readAsDataURL(file)
  }

  return <section className="retailer-trust-actions panel" aria-labelledby="retailer-trust-title">
    <div className="retailer-trust-heading"><div><span className="eyebrow"><Star size={13} /> DELIVERY FEEDBACK</span><h2 id="retailer-trust-title">How did {order.chosenSupplier.name} do?</h2><p>Share a delivery rating or open an issue for this order.</p></div></div>
    {error && <p className="retailer-trust-error" role="alert">{error}</p>}
    {notice && <p className="retailer-trust-notice" role="status"><Check size={14} /> {notice}</p>}

    <div className="retailer-trust-grid">
      <section className="retailer-trust-card">
        <h3><Star size={15} /> Rate this delivery</h3>
        {review ? <div className="retailer-trust-submitted"><b>Your rating · {review.rating}/5</b>{review.comment && <p>{review.comment}</p>}{review.reply && <div><small>Supplier reply · {dateTime(review.repliedAt)}</small><p>{review.reply}</p></div>}</div> : <form className="retailer-trust-form" onSubmit={submitReview}>
          <div className="retailer-rating-picker" role="group" aria-label="Choose a rating from 1 to 5 stars">{[1, 2, 3, 4, 5].map(value => <button key={value} type="button" className={value <= rating ? 'selected' : ''} aria-label={`${value} star${value === 1 ? '' : 's'}`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star size={19} fill={value <= rating ? 'currentColor' : 'none'} /></button>)}</div>
          <label>Optional comment<textarea rows="2" maxLength="500" value={comment} onChange={event => setComment(event.target.value)} placeholder="What went well, or what could improve?" /></label>
          <button className="button button-secondary" disabled={saving}>{saving ? 'Submitting…' : 'Submit rating'}</button>
        </form>}
      </section>

      <section className="retailer-trust-card">
        <h3><ShieldAlert size={15} /> Report an issue</h3>
        {dispute ? <div className="retailer-trust-submitted"><b>Issue {dispute.status.replaceAll('_', ' ')} · {dispute.category.replaceAll('_', ' ')}</b>{dispute.item && <p>Order line: {dispute.item.brand} {dispute.item.product}{dispute.claimedQuantity != null ? ` · claimed quantity ${dispute.claimedQuantity}` : ''}</p>}<p>{dispute.description}</p>{dispute.supplierResponse && <div className="retailer-dispute-response"><b>Supplier response · {dispute.supplierResponse.action.replaceAll('_', ' ')}</b><p>{dispute.supplierResponse.reason}</p>{dispute.supplierResponse.creditAmount != null && <strong>Credit note offer: Rs {Number(dispute.supplierResponse.creditAmount).toLocaleString('en-IN')}</strong>}</div>}{dispute.status === 'credit_offered' && <><label>Reply to the offer<textarea rows="2" minLength="3" maxLength="500" value={creditResponse} onChange={event => setCreditResponse(event.target.value)} placeholder="Add a note (required)" /></label><div className="retailer-credit-actions"><button type="button" className="button button-primary" disabled={saving || creditResponse.trim().length < 3} onClick={() => answerCreditOffer(true)}>Accept credit</button><button type="button" className="button button-secondary" disabled={saving || creditResponse.trim().length < 3} onClick={() => answerCreditOffer(false)}>Decline offer</button></div></>}{dispute.photoProof && <span className="retailer-photo-name">Evidence attached: {dispute.photoProof.fileName}</span>}{dispute.resolutionLog.map((event, index) => <div className="retailer-resolution-entry" key={`${event.at}-${index}`}><small>{event.status.replaceAll('_', ' ')} · {dateTime(event.at)}</small><p>{event.message}</p></div>)}</div> : <form className="retailer-trust-form" onSubmit={submitDispute}>
          <label>Issue type<select value={category} onChange={event => { setCategory(event.target.value); setItemIndex(''); setClaimedQuantity('') }}><option value="damaged">Damaged goods</option><option value="shortage">Short item / shortage</option><option value="wrong_item">Wrong item</option><option value="quality">Product quality</option><option value="invoice">Invoice mismatch</option><option value="delivery">Delivery issue</option><option value="other">Other</option></select></label>
          {['shortage', 'wrong_item', 'damaged'].includes(category) && <label>Order line<select required={['shortage', 'wrong_item'].includes(category)} value={itemIndex} onChange={event => setItemIndex(event.target.value)}><option value="">Select a product</option>{order.items.map((item, index) => <option value={index} key={`${item.id}-${index}`}>{item.brand} {item.product} · {item.quantity} {item.unit}</option>)}</select></label>}
          {category === 'shortage' && itemIndex !== '' && <label>Quantity received (optional)<input type="number" min="0" max={order.items[Number(itemIndex)].quantity} step="1" value={claimedQuantity} onChange={event => setClaimedQuantity(event.target.value)} /></label>}
          <label>What happened?<textarea required minLength="8" maxLength="1000" rows="2" value={description} onChange={event => setDescription(event.target.value)} placeholder="Describe the issue so the supplier can investigate" /></label>
          <label className="retailer-photo-field"><Camera size={14} /> Photo proof {['shortage', 'damaged', 'wrong_item'].includes(category) ? '(required, max 150 KB)' : '(optional, max 150 KB)'}<input type="file" required={['shortage', 'damaged', 'wrong_item'].includes(category)} accept="image/jpeg,image/png,image/webp" onChange={event => readPhoto(event.target.files?.[0])} /></label>
          {photo && <span className="retailer-photo-name">{photo.fileName} attached</span>}
          <button className="button button-secondary" disabled={saving}>{saving ? 'Sending…' : 'Send issue to supplier'}</button>
        </form>}
      </section>
    </div>
  </section>
}
