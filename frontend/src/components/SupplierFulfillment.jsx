import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, BadgeCheck, Check, ClipboardList, FileText, MapPin, PackageCheck, Printer, Route, Send, Truck } from 'lucide-react'
import { apiClient } from '../api/client'
import { formatINR } from '../data/mockData'
import { groupRouteBatches } from '../data/fulfillmentData'
import './SupplierFulfillment.css'

const MAX_PROOF_LENGTH = 700_000
const MAX_SOURCE_IMAGE_SIZE = 15 * 1024 * 1024
const MAX_INVOICE_SIZE = 512 * 1024

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Could not read the invoice file.'))
    reader.onerror = () => reject(reader.error || new Error('Could not read the invoice file.'))
    reader.readAsDataURL(file)
  })
}

async function encodeProofPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP delivery photo.')
  }
  if (file.size > MAX_SOURCE_IMAGE_SIZE) {
    throw new Error('Choose a photo smaller than 15 MB.')
  }

  const bitmap = await createImageBitmap(file)
  try {
    for (const maxDimension of [1280, 1024, 800, 640]) {
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
      const width = Math.max(1, Math.round(bitmap.width * scale))
      const height = Math.max(1, Math.round(bitmap.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Could not prepare the delivery photo.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      context.drawImage(bitmap, 0, 0, width, height)

      for (const quality of [0.82, 0.68, 0.54]) {
        const value = canvas.toDataURL('image/jpeg', quality)
        if (value.length <= MAX_PROOF_LENGTH) return value
      }
    }
  } finally {
    bitmap.close()
  }
  throw new Error('This photo is still too large after compression. Choose a smaller image.')
}

const nextStages = {
  approved: ['confirmed', 'Confirm order'],
  confirmed: ['packed', 'Mark packed'],
  packed: ['dispatched', 'Dispatch order'],
  dispatched: ['delivered', 'Confirm delivery'],
  preparing: ['ready_for_pickup', 'Mark ready for retailer pickup'],
  ready_for_pickup: ['received', 'Confirm receipt'],
}

const stageNames = {
  approved: 'Confirmed order',
  confirmed: 'Confirmed',
  packed: 'Packed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for pickup',
  received: 'Received',
}

const dateLabel = value => value
  ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  : 'Date not set'

export default function SupplierFulfillment({ order: currentOrder, orders = [], supplierSlug, refresh, onNotice, onError }) {
  const supplierOrders = useMemo(
    () => (orders.length ? orders : currentOrder ? [currentOrder] : [])
      .filter(item => item.chosenSupplierSlug === supplierSlug),
    [orders, currentOrder, supplierSlug],
  )
  const [selectedOrderId, setSelectedOrderId] = useState(currentOrder?.id || '')
  const order = supplierOrders.find(item => item.id === selectedOrderId) || supplierOrders[0] || currentOrder
  const [invoiceNumber, setInvoiceNumber] = useState(order?.invoice?.invoiceNumber || '')
  const [invoiceDate, setInvoiceDate] = useState(order?.invoice?.invoiceDate || '')
  const [gstin, setGstin] = useState(order?.invoice?.gstin || '')
  const [invoiceFile, setInvoiceFile] = useState(order?.invoice?.fileName || '')
  const [invoiceData, setInvoiceData] = useState(order?.invoice?.fileData || '')
  const [invoiceLines, setInvoiceLines] = useState([])
  const [shortageIndex, setShortageIndex] = useState(0)
  const [availableQuantity, setAvailableQuantity] = useState('')
  const [substitute, setSubstitute] = useState({ brand: '', product: '', pack: '', unit: '', unitPrice: '' })
  const [shortageNote, setShortageNote] = useState('')
  const [proofType, setProofType] = useState('photo')
  const [proofValue, setProofValue] = useState('')
  const [proofFileName, setProofFileName] = useState('')
  const [fulfilledQuantities, setFulfilledQuantities] = useState([])
  const [pickedItems, setPickedItems] = useState([])
  const [saving, setSaving] = useState(false)
  const [selectedStops, setSelectedStops] = useState([])
  const includedLiveStops = useRef(new Set())
  const previousSupplierSlug = useRef(supplierSlug)
  const isWinningSupplier = order?.chosenSupplierSlug === supplierSlug
  const canFulfil = isWinningSupplier && ['approved', 'confirmed', 'packed', 'dispatched', 'preparing', 'ready_for_pickup'].includes(order?.status)
  const canEditBeforeDispatch = isWinningSupplier && ['approved', 'confirmed', 'packed'].includes(order?.status)
  const nextStage = canFulfil ? nextStages[order.status] : null
  const routeStops = useMemo(() => supplierOrders
    .filter(item => ['approved', 'confirmed', 'packed', 'dispatched', 'preparing', 'ready_for_pickup'].includes(item.status))
    .map(item => {
      const cartons = item.items.reduce((sum, line) => sum + (line.unit.toLowerCase().includes('carton') ? line.quantity : 0), 0)
      return {
        id: item.id,
        reference: item.reference,
        retailer: item.retailerName,
        pincode: item.deliveryAddress?.pincode || '',
        deliveryDate: item.deliveryAddress?.deliveryDate || item.quotes.find(quote => quote.id === supplierSlug)?.deliveryDate?.slice(0, 10) || '',
        cartons: Math.max(1, cartons),
        value: item.quotes.find(quote => quote.id === supplierSlug)?.total || 0,
        sample: false,
      }
    }), [supplierOrders, supplierSlug])
  const selectedRouteStops = routeStops.filter(stop => selectedStops.includes(stop.id))
  const batches = groupRouteBatches(selectedRouteStops)
  const pendingShortages = order?.shortages?.filter(shortage => shortage.status === 'pending') || []

  useEffect(() => {
    if (previousSupplierSlug.current === supplierSlug) return
    previousSupplierSlug.current = supplierSlug
    includedLiveStops.current.clear()
    setSelectedStops([])
  }, [supplierSlug])

  useEffect(() => {
    const availableIds = new Set(routeStops.map(stop => stop.id))
    setSelectedStops(current => [
      ...current.filter(id => availableIds.has(id)),
      ...routeStops.filter(stop => !includedLiveStops.current.has(stop.id)).map(stop => stop.id),
    ])
    for (const stop of routeStops) includedLiveStops.current.add(stop.id)
  }, [routeStops])

  useEffect(() => {
    if (supplierOrders.some(item => item.id === selectedOrderId)) return
    setSelectedOrderId(supplierOrders[0]?.id || '')
  }, [supplierOrders, selectedOrderId])

  useEffect(() => {
    if (!order) return
    setInvoiceNumber(order.invoice?.invoiceNumber || '')
    setInvoiceDate(order.invoice?.invoiceDate || '')
    setGstin(order.invoice?.gstin || '')
    setInvoiceFile(order.invoice?.fileName || '')
    setInvoiceData(order.invoice?.fileData || '')
    setFulfilledQuantities(order.fulfilledQuantities?.map(String) || order.items.map(item => String(item.quantity)))
    setPickedItems(order.items.map(() => false))
    setProofType('photo')
    setProofValue('')
    setProofFileName('')
    setShortageIndex(0)
    setAvailableQuantity('')
    setSubstitute({ brand: '', product: '', pack: '', unit: '', unitPrice: '' })
    setShortageNote('')
    const quote = order.quotes.find(item => item.id === supplierSlug)
    setInvoiceLines(order.invoice?.lines?.map(line => ({
      ...line,
      quantity: String(line.quantity),
      unitPrice: String(line.unitPrice),
    })) || order.items.map((item, index) => ({
      description: `${item.brand} ${item.product}`,
      quantity: String(order.fulfilledQuantities?.[index] ?? item.quantity),
      unitPrice: String(quote?.prices?.[index] ?? ''),
    })))
  }, [order?.id, order?.createdAt])

  async function runAction(action, successMessage) {
    setSaving(true)
    onError('')
    try {
      await action()
      await refresh()
      onNotice(successMessage)
    } catch (error) {
      onError(error.message)
    } finally {
      setSaving(false)
    }
  }

  function advanceOrder() {
    if (!nextStage || !order) return
    const [status] = nextStage
    const details = status === 'delivered'
      ? { deliveryProof: { type: proofType, value: proofValue, fileName: proofFileName } }
      : status === 'dispatched'
        ? { fulfilledQuantities: fulfilledQuantities.map(Number) }
        : {}
    runAction(() => apiClient.demo.updateOrderStatus(order.id, status, details), `Order status updated to ${stageNames[status]}.`)
  }

  const fulfilledQuantitiesValid = fulfilledQuantities.length === order?.items?.length &&
    fulfilledQuantities.every((quantity, index) => Number.isInteger(Number(quantity)) &&
      Number(quantity) >= 0 && Number(quantity) <= order.items[index].quantity)

  function saveInvoice(event) {
    event.preventDefault()
    if (!order) return
    const lines = invoiceLines.map(line => ({
      description: line.description,
      quantity: Number(line.quantity),
      unitPrice: Number(line.unitPrice),
    }))
    runAction(() => apiClient.demo.saveInvoice(order.id, { invoiceNumber, invoiceDate, gstin, fileName: invoiceFile, fileData: invoiceData, lines }), 'GST invoice uploaded and checked against the purchase order.')
  }

  function reportShortage(event) {
    event.preventDefault()
    if (!order) return
    const selectedItem = order.items[Number(shortageIndex)]
    const payload = {
      itemIndex: Number(shortageIndex),
      availableQuantity: Number(availableQuantity),
      note: shortageNote,
      substitute: { ...substitute, unitPrice: Number(substitute.unitPrice) },
    }
    if (Number(availableQuantity) >= selectedItem.quantity) {
      onError('Available quantity must be less than the retailer’s requested quantity.')
      return
    }
    runAction(() => apiClient.demo.reportShortage(order.id, payload), 'Shortage sent to the retailer for approval.')
  }

  async function selectProofPhoto(event) {
    const file = event.target.files?.[0]
    setProofValue('')
    setProofFileName('')
    onError('')
    if (!file) return
    try {
      setProofValue(await encodeProofPhoto(file))
      setProofFileName(file.name)
    } catch (error) {
      onError(error.message)
      event.target.value = ''
    }
  }

  async function selectInvoiceFile(event) {
    const file = event.target.files?.[0]
    setInvoiceFile('')
    setInvoiceData('')
    onError('')
    if (!file) return
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      onError('Choose a PDF, JPEG, or PNG invoice.')
      event.target.value = ''
      return
    }
    if (!file.size || file.size > MAX_INVOICE_SIZE) {
      onError('Choose a non-empty invoice file no larger than 512 KB.')
      event.target.value = ''
      return
    }
    try {
      setInvoiceData(await readFileAsDataUrl(file))
      setInvoiceFile(file.name)
    } catch (error) {
      onError(error.message)
      event.target.value = ''
    }
  }

  return <div className="fulfillment-workspace">
    <section className="panel fulfillment-heading">
      <div><span className="eyebrow"><PackageCheck size={13} /> ORDER OPERATIONS</span><h2>Orders &amp; fulfilment</h2><p>Prepare approved purchase orders and keep the retailer updated at each step.</p></div>
      <div className="fulfillment-heading-actions">
        {supplierOrders.length > 1 && <label>Purchase order<select value={order?.id || ''} onChange={event => setSelectedOrderId(event.target.value)}>{supplierOrders.map(item => <option value={item.id} key={item.id}>{item.reference} · {stageNames[item.status] || item.status}</option>)}</select></label>}
        {order && <span className={`status-badge ${isWinningSupplier ? 'badge-green' : 'badge-blue'}`}><i />{isWinningSupplier ? stageNames[order.status] || 'Order approved' : 'Demo workspace'}</span>}
      </div>
    </section>

    {isWinningSupplier ? <section className="fulfillment-columns">
      <article className="panel fulfillment-order-card">
        <div className="panel-heading"><div><span className="step-overline">PURCHASE ORDER · {order.reference}</span><h3>{order.retailerName}</h3><p><MapPin size={13} /> {[order.deliveryAddress?.address, order.deliveryAddress?.pincode].filter(Boolean).join(' · ') || 'Delivery details not provided'}</p></div><b>{formatINR(order.quotes.find(quote => quote.id === supplierSlug)?.total || 0)}</b></div>
        <div className="fulfillment-stage-list">{['confirmed', 'packed', 'dispatched', 'delivered'].map((status, index) => {
          const currentIndex = ['approved', 'confirmed', 'packed', 'dispatched', 'delivered'].indexOf(order.status)
          return <div className={index < currentIndex ? 'complete' : index === currentIndex ? 'current' : ''} key={status}><span>{index + 1}</span><b>{stageNames[status]}</b></div>
        })}</div>
        <div className="fulfillment-items"><div className="fulfillment-items-head"><b><ClipboardList size={15} /> Pick list</b><button type="button" className="button button-secondary" onClick={() => window.print()}><Printer size={14} /> Print list / packing slip</button></div>
          {order.items.map((item, index) => <div className="fulfillment-item-row" key={`${item.id}-${index}`}><span>{item.brand} {item.product}<small>{item.pack}</small></span><b>{item.quantity} {item.unit}</b><button type="button" className={`pick-check ${pickedItems[index] ? 'is-picked' : ''}`} aria-pressed={Boolean(pickedItems[index])} onClick={() => setPickedItems(current => current.map((picked, itemIndex) => itemIndex === index ? !picked : picked))}>{pickedItems[index] ? '✓ Picked' : '□ Mark picked'}</button></div>)}
        </div>
        {order.invoice && <div className="fulfillment-invoice-saved"><FileText size={15} /><span><b>GST invoice {order.invoice.invoiceNumber}</b><small>{order.invoice.gstin} · <a href={order.invoice.fileData} download={order.invoice.fileName}>{order.invoice.fileName}</a></small></span></div>}
        {nextStage && <div className="fulfillment-next-action">
          {nextStage[0] === 'dispatched' && <fieldset className="fulfillment-quantity-fields"><legend>Quantities packed for dispatch</legend><p>Record the actual quantity packed for each line. This supports an accurate fill-rate scorecard.</p>{order.items.map((item, index) => <label key={`${item.id}-fulfilled`}>{item.brand} {item.product}<small>Requested {item.quantity} {item.unit}</small><input type="number" min="0" max={item.quantity} step="1" value={fulfilledQuantities[index] ?? item.quantity} onChange={event => setFulfilledQuantities(current => current.map((quantity, quantityIndex) => quantityIndex === index ? event.target.value : quantity))} aria-label={`Quantity packed for ${item.brand} ${item.product}`} /></label>)}</fieldset>}
          {nextStage[0] === 'delivered' && <div className="proof-fields"><label>Proof type<select value={proofType} onChange={event => { setProofType(event.target.value); setProofValue(''); setProofFileName('') }}><option value="photo">Delivery photo</option><option value="signature">Retailer signature</option></select></label>{proofType === 'photo' ? <label>Photo proof<input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectProofPhoto} />{proofFileName && <small>{proofFileName} · compressed for this demo</small>}</label> : <label>Recipient name / signature<input value={proofValue} onChange={event => setProofValue(event.target.value)} placeholder="Type recipient’s name" /></label>}<small>Photos are compressed and held in volatile demo memory; they are not stored durably.</small></div>}
          <button type="button" className="button button-primary" disabled={saving || (nextStage[0] === 'dispatched' && (pendingShortages.length > 0 || !fulfilledQuantitiesValid)) || (nextStage[0] === 'delivered' && !proofValue.trim())} onClick={advanceOrder}>{saving ? 'Saving…' : nextStage[0] === 'dispatched' && pendingShortages.length ? 'Waiting for retailer decision' : nextStage[1]} <Send size={14} /></button>
        </div>}
        {order.deliveryProof && <div className="fulfillment-invoice-saved"><BadgeCheck size={15} /><span><b>Delivery proof recorded · {order.deliveryProof.type}</b>{order.deliveryProof.type === 'photo' && order.deliveryProof.value.startsWith('data:image/') ? <img className="delivery-proof-image" src={order.deliveryProof.value} alt={order.deliveryProof.fileName || 'Delivery proof'} /> : <small>{order.deliveryProof.value}</small>}</span></div>}
        <div className="fulfillment-print">
          <h1>OrderBridge · Pick list / packing slip</h1><p>{order.reference} · {order.retailerName} · {order.deliveryAddress?.pincode}</p>
          {order.items.map((item, index) => <p key={`${item.id}-print-${index}`}>{pickedItems[index] ? '✓' : '□'} {item.quantity} {item.unit} — {item.brand} {item.product} ({item.pack})</p>)}
        </div>
      </article>

      {canEditBeforeDispatch && <article className="panel fulfillment-invoice-card">
        <div className="fulfillment-card-title"><FileText size={17} /><div><h3>Dispatch &amp; GST invoice</h3><p>Attach invoice details to this approved order.</p></div></div>
        <form className="fulfillment-invoice-form" onSubmit={saveInvoice}>
          <label>Invoice number<input required maxLength={40} value={invoiceNumber} onChange={event => setInvoiceNumber(event.target.value)} placeholder="e.g. ST/2026/104" /></label>
          <label>Invoice date<input required type="date" value={invoiceDate} onChange={event => setInvoiceDate(event.target.value)} /></label>
          <label>Supplier GSTIN<input required minLength={15} maxLength={15} value={gstin} onChange={event => setGstin(event.target.value.toUpperCase())} placeholder="15-character GSTIN" /></label>
          <label>Invoice file<input required type="file" accept="application/pdf,image/jpeg,image/png" onChange={selectInvoiceFile} />{invoiceFile && <small>{invoiceFile} · ready to upload</small>}</label>
          <fieldset className="invoice-match-fields"><legend>Invoice line items</legend><p>Enter the amounts and quantities shown on the invoice. These are matched against the accepted quote and dispatched quantities.</p>
            <div className="invoice-match-header"><span>PRODUCT DESCRIPTION</span><span>QTY</span><span>UNIT PRICE</span></div>
            {order.items.map((item, index) => <div className="invoice-match-row" key={`invoice-${item.id}-${index}`}>
              <label className="sr-only" htmlFor={`invoice-description-${index}`}>Invoice product description for {item.product}</label><input id={`invoice-description-${index}`} required maxLength={240} value={invoiceLines[index]?.description || ''} onChange={event => setInvoiceLines(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, description: event.target.value } : line))} />
              <label className="sr-only" htmlFor={`invoice-quantity-${index}`}>Invoice quantity for {item.product}</label><input id={`invoice-quantity-${index}`} required type="number" min="0" max="1000000" step="1" value={invoiceLines[index]?.quantity ?? ''} onChange={event => setInvoiceLines(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, quantity: event.target.value } : line))} />
              <label className="sr-only" htmlFor={`invoice-price-${index}`}>Invoice unit price for {item.product}</label><input id={`invoice-price-${index}`} required type="number" min="0" max="10000000" step="0.01" value={invoiceLines[index]?.unitPrice ?? ''} onChange={event => setInvoiceLines(current => current.map((line, lineIndex) => lineIndex === index ? { ...line, unitPrice: event.target.value } : line))} />
            </div>)}
          </fieldset>
          <button type="submit" className="button button-secondary" disabled={saving || !invoiceFile || !invoiceData}><FileText size={14} /> Save invoice details</button>
          <small>Invoice files up to 512 KB are kept in volatile demo memory and are not stored durably. Line matching uses the entries above; no document is parsed.</small>
        </form>
        {order.invoice?.matching && <div className={`invoice-match-result ${order.invoice.matchingStatus === 'matched' ? 'invoice-match-ok' : 'invoice-match-warning'}`} role={order.invoice.matchingStatus === 'matched' ? 'status' : 'alert'}>
          {order.invoice.matchingStatus === 'matched' ? <Check size={16} /> : <AlertTriangle size={16} />}
          <div><b>{order.invoice.matchingStatus === 'matched' ? 'Invoice lines match the purchase order' : 'Invoice mismatch found'}</b>
            {order.invoice.matching.filter(line => !line.matches).map(line => <span key={line.itemIndex}>{line.expected.description}: {line.mismatches.map(value => value === 'unit_price' ? 'unit price' : value).join(', ')} mismatch (expected qty {line.expected.quantity}, {formatINR(line.expected.unitPrice)} each; invoice qty {line.invoiced.quantity}, {formatINR(line.invoiced.unitPrice)} each)</span>)}
          </div>
        </div>}
      </article>}
    </section> : <section className="panel fulfillment-unavailable"><PackageCheck size={20} /><div><b>{order?.status === 'delivered' ? 'This order is delivered' : 'No approved order for this supplier yet'}</b><p>Retailers approve a quote before a purchase order appears here. Approval is always explicit.</p></div></section>}

    {canEditBeforeDispatch && <section className="panel fulfillment-shortage">
      <div className="fulfillment-card-title"><PackageCheck size={17} /><div><h3>Shortage or substitute</h3><p>Ask the retailer before changing any line in the purchase order.</p></div></div>
      {pendingShortages.map(shortage => <div className="pending-substitution" key={shortage.id}><b>Waiting for retailer · {shortage.originalItem.product}</b><span>{shortage.availableQuantity} of {shortage.originalItem.quantity} {shortage.originalItem.unit} available{shortage.substitute ? ` · substitute: ${shortage.substitute.brand} ${shortage.substitute.product} at ${formatINR(shortage.substitute.unitPrice)}` : ''}</span></div>)}
      <form className="shortage-form" onSubmit={reportShortage}>
        <label>Order item<select value={shortageIndex} onChange={event => { setShortageIndex(event.target.value); setAvailableQuantity(0) }}>{order.items.map((item, index) => <option value={index} key={`${item.id}-${index}`}>{item.brand} {item.product} · requested {item.quantity} {item.unit}</option>)}</select></label>
        <label>Available quantity<input required type="number" min="0" max={Math.max(0, (order.items[Number(shortageIndex)]?.quantity || 1) - 1)} value={availableQuantity} onChange={event => setAvailableQuantity(event.target.value)} /></label>
        <label>Substitute brand<input required value={substitute.brand} onChange={event => setSubstitute(current => ({ ...current, brand: event.target.value }))} placeholder="Brand" /></label>
        <label>Substitute product<input required value={substitute.product} onChange={event => setSubstitute(current => ({ ...current, product: event.target.value }))} placeholder="Product name" /></label>
        <label>Pack size<input required value={substitute.pack} onChange={event => setSubstitute(current => ({ ...current, pack: event.target.value }))} placeholder="e.g. 1 kg · 10 packets" /></label>
        <label>Unit<input required value={substitute.unit} onChange={event => setSubstitute(current => ({ ...current, unit: event.target.value }))} /></label>
        <label>Unit price (Rs)<input required type="number" min="0" step="0.01" value={substitute.unitPrice} onChange={event => setSubstitute(current => ({ ...current, unitPrice: event.target.value }))} /></label>
        <label className="shortage-note">Note to retailer<input maxLength={240} value={shortageNote} onChange={event => setShortageNote(event.target.value)} placeholder="Explain the shortage or alternative" /></label>
        <button type="submit" className="button button-secondary" disabled={saving}><Send size={14} /> Request retailer approval</button>
      </form>
    </section>}

    <section className="panel route-planner">
      <div className="fulfillment-card-title"><Route size={17} /><div><h3>Route &amp; truck-fill planner</h3><p>Group stops by delivery date and pincode to preview efficient runs.</p></div></div>
      <div className="route-sample-note">Select approved orders to group deliveries by pincode and day. Truck capacity is illustrative; this prototype does not book vehicles, assign drivers, or arrange delivery.</div>
      <div className="route-stop-picker">{routeStops.map(stop => <label key={stop.id}><input type="checkbox" checked={selectedStops.includes(stop.id)} onChange={event => setSelectedStops(current => event.target.checked ? [...current, stop.id] : current.filter(id => id !== stop.id))} /><span><b>{stop.retailer}</b><small>{stop.reference}{stop.pincode ? ` · ${stop.pincode}` : ''}{stop.deliveryDate ? ` · ${dateLabel(stop.deliveryDate)}` : ''} · {stop.cartons} cases</small></span></label>)}</div>
      <h4 className="route-batch-label">Grouped runs · {batches.length}</h4>
      {!batches.length && <div className="empty-state">Select one or more stops to create a route batch.</div>}
      <div className="route-batches">{batches.map(batch => <article className="route-batch" key={batch.id}>
        <div className="route-batch-heading"><div><b><MapPin size={14} /> Pincode {batch.pincode}</b><small>{dateLabel(batch.deliveryDate)} · {batch.stops.length} stops</small></div><strong>{batch.cartons} / 24 cases</strong></div>
        <div className="truck-fill-track"><span style={{ width: `${batch.fillPercent}%` }} /></div>
        <small>{batch.overflow ? 'Over truck capacity — split this batch' : `${batch.fillPercent}% estimated truck fill`} · {formatINR(batch.orderValue)} combined value</small>
        <ul>{batch.stops.map(stop => <li key={stop.id}>{stop.retailer}<span>{stop.reference}</span></li>)}</ul>
      </article>)}</div>
      {liveStop && <div className="route-live-stop"><Truck size={15} /><span>Live approved order {liveStop.reference} will join its pincode/date group above.</span></div>}
    </section>
  </div>
}
