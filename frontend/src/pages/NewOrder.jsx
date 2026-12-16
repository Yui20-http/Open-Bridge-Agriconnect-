import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Mic, MicOff, Plus, RotateCcw, Send, Sparkles, WandSparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeading } from '../components/Shared'
import { apiClient } from '../api/client'
import { suppliers as demoSuppliers } from '../data/mockData'
import './NewOrder.css'

const voiceLanguages = [
  ['en-IN', 'English (India)'],
  ['hi-IN', 'Hindi'],
  ['hi-IN', 'Hinglish'],
  ['mr-IN', 'Marathi'],
]

export default function NewOrder() {
  const [message, setMessage] = useState('')
  const [retailerName, setRetailerName] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [deliveryPincode, setDeliveryPincode] = useState('')
  const [branches, setBranches] = useState([])
  const [branchId, setBranchId] = useState('')
  const [warehouseId, setWarehouseId] = useState('')
  const [branchLoadError, setBranchLoadError] = useState('')
  const [items, setItems] = useState([])
  const [parsed, setParsed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [suppliersLoading, setSuppliersLoading] = useState(true)
  const [selected, setSelected] = useState([])
  const [supplierOptions, setSupplierOptions] = useState(demoSuppliers)
  const [retailerSelections, setRetailerSelections] = useState({})
  const [demoMode, setDemoMode] = useState(true)
  const [error, setError] = useState('')
  const [voiceLanguage, setVoiceLanguage] = useState('en-IN')
  const [voiceStatus, setVoiceStatus] = useState('')
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)
  const navigate = useNavigate()
  const selectedBranch = branches.find(branch => branch.id === branchId)

  const canSend = items.length > 0 && items.every(item =>
    item.brand?.trim() && item.product?.trim() && item.pack?.trim() &&
    item.unit?.trim() && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0,
  )

  useEffect(() => {
    let active = true
    apiClient.demo.bootstrap().then(data => {
      if (active) setBranches(data.branches || [])
    }).catch(loadError => {
      if (active) setBranchLoadError(loadError.message)
    })
    apiClient.suppliers.list().then(data => {
      if (!active) return
      setSupplierOptions(data)
      setSelected([])
      setDemoMode(false)
      setSuppliersLoading(false)
    }).catch(() => {
      if (!active) return
      setDemoMode(true)
      apiClient.demo.bootstrap().then(data => {
        if (!active) return
        const demoOptions = data.suppliers.map(supplier => ({ ...supplier, id: supplier.slug }))
        setSupplierOptions(demoOptions)
        setSelected([])
        setRetailerSelections(Object.fromEntries(demoOptions.map(supplier => [
          supplier.id,
          supplier.retailers?.length === 1 ? supplier.retailers[0].id : '',
        ])))
      }).catch(() => {
        if (active) setSupplierOptions(demoSuppliers)
      }).finally(() => { if (active) setSuppliersLoading(false) })
    })
    return () => {
      active = false
      recognitionRef.current?.stop()
    }
  }, [])

  async function createDraft() {
    if (!message.trim()) return
    setLoading(true)
    setError('')
    try {
      const draft = await apiClient.ai.parseOrder(message.trim())
      setItems(draft.items.map((item, index) => ({
        ...item,
        id: `ai-${index}`,
        uncertain: item.uncertain || !item.pack,
      })))
      setParsed(true)
    } catch (parseError) {
      setError(parseError.message)
    } finally {
      setLoading(false)
    }
  }

  function addManualItem() {
    setItems(current => [...current, {
      id: `manual-${Date.now()}`,
      brand: '',
      product: '',
      pack: '',
      quantity: '',
      unit: '',
      uncertain: true,
    }])
    setParsed(true)
    setError('')
  }

  function toggleVoice() {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
      setListening(false)
      setVoiceStatus('Voice input stopped.')
      return
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceStatus('Voice dictation is not supported in this browser. You can still type or paste your order.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = voiceLanguage
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0].transcript).join(' ')
      setMessage(current => [current.trim(), transcript].filter(Boolean).join(' '))
      setVoiceStatus('Transcript added. Review it before creating the draft.')
    }
    recognition.onerror = event => {
      setVoiceStatus(`Voice input error: ${event.error}. You can type your order instead.`)
      setListening(false)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
    }
    recognitionRef.current = recognition
    setListening(true)
    setVoiceStatus('Listening… speak your order.')
    try {
      recognition.start()
    } catch (voiceError) {
      recognitionRef.current = null
      setListening(false)
      setVoiceStatus(`Voice input could not start: ${voiceError.message}`)
    }
  }

  function updateItem(id, key, value) {
    setItems(current => current.map(item => item.id === id ? { ...item, [key]: value } : item))
  }

  function toggleSupplier(id) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  }

  async function sendRfq() {
    if (!selected.length || !items.length) return
    if (!canSend) {
      setError('Complete the brand, product, pack size, quantity, and unit for every line item before sending.')
      return
    }
    if (!retailerName.trim()) {
      setError('Enter your shop name before sending this request.')
      return
    }
    const orderMessage = message.trim() || items
      .map(item => `${item.quantity} ${item.unit} ${item.brand} ${item.product} ${item.pack}`.trim())
      .join(', ')
    if (demoMode) {
      setLoading(true)
      setError('')
      try {
        const retailerIds = Object.fromEntries(selected
          .filter(slug => retailerSelections[slug])
          .map(slug => [slug, retailerSelections[slug]]))
        const createdOrder = await apiClient.demo.createRfq({
          retailerName: retailerName.trim(),
          message: orderMessage,
          supplierSlugs: selected,
          retailerIds,
          deliveryAddress: { address: deliveryAddress.trim(), pincode: deliveryPincode.trim() },
          branchId,
          warehouseId,
          items: items.map(({ brand, product, pack, quantity, unit, uncertain }) => ({
            brand: brand.trim(),
            product: product.trim(),
            pack: pack.trim(),
            quantity: Number(quantity),
            unit: unit.trim(),
            uncertain: Boolean(uncertain),
          })),
        })
        navigate(`/app/rfq/${createdOrder.id}`)
      } catch (createError) {
        setError(createError.message)
      } finally {
        setLoading(false)
      }
      return
    }
    setLoading(true)
    setError('')
    try {
      const rfq = await apiClient.rfqs.create({
        retailerName: retailerName.trim(),
        message: orderMessage,
        supplierIds: selected,
        deliveryAddress: { address: deliveryAddress.trim(), pincode: deliveryPincode.trim() },
        items: items.map(({ productId, brand, product, pack, quantity, unit, uncertain }) => ({
          productId,
          brand: brand.trim(),
          product: product.trim(),
          pack: pack.trim(),
          quantity: Number(quantity),
          unit: unit.trim(),
          uncertain: Boolean(uncertain),
        })),
      })
      navigate(`/app/rfq/${rfq._id}`)
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setLoading(false)
    }
  }

  return <div className="new-order-page">
    <PageHeading eyebrow="NEW RFQ" title="Start with your message" description="Write or dictate your order. Review the AI draft before it goes to any supplier." action={<Link to="/app" className="button button-quiet">Save for later</Link>} />
    <div className="order-progress"><span className="progress-current"><i>1</i> Build your order</span><span /><span><i>2</i> Compare quotes</span><span /><span><i>3</i> Approve</span></div>
    <div className="order-editor-grid">
      <section className="panel message-panel">
        <div className="panel-heading"><div><span className="step-overline">STEP 1 · YOUR MESSAGE</span><h2>What do you need?</h2><p>English, Hindi, Marathi, or Hinglish.</p></div><span className="message-platform"><span /> Private draft</span></div>
        <label className="sr-only" htmlFor="order-message">Order message</label>
        <textarea id="order-message" className="order-textarea" value={message} onChange={event => setMessage(event.target.value)} placeholder="e.g. bhaiya 10 carton Parle-G..." />
        <div className="order-details-fields">
          <label>Shop name<input required value={retailerName} onChange={event => setRetailerName(event.target.value)} placeholder="Your shop name" /></label>
          <label>Delivery address<input value={deliveryAddress} onChange={event => setDeliveryAddress(event.target.value)} placeholder="Delivery address (optional)" /></label>
          <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={deliveryPincode} onChange={event => setDeliveryPincode(event.target.value.replace(/\D/g, ''))} placeholder="Pincode (optional)" /></label>
          {demoMode && branches.length > 0 && <label>Branch<select value={branchId} onChange={event => { setBranchId(event.target.value); setWarehouseId('') }}><option value="">Select a branch (optional)</option>{branches.map(branch => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>}
          {demoMode && selectedBranch?.warehouses?.length > 0 && <label>Warehouse<select value={warehouseId} onChange={event => setWarehouseId(event.target.value)}><option value="">Select a warehouse (optional)</option>{selectedBranch.warehouses.map(warehouse => <option value={warehouse.id} key={warehouse.id}>{warehouse.name}</option>)}</select></label>}
        </div>
        {demoMode && branchLoadError && <p className="voice-status" role="status">Branch selection is unavailable: {branchLoadError}</p>}
        <div className="message-footer">
          <div className="voice-controls">
            <label className="sr-only" htmlFor="voice-language">Voice language</label>
            <select id="voice-language" value={voiceLanguage} onChange={event => setVoiceLanguage(event.target.value)} aria-label="Voice input language">{voiceLanguages.map(([value, label]) => <option value={value} key={label}>{label}</option>)}</select>
            <button className={`voice-button ${listening ? 'voice-listening' : ''}`} type="button" onClick={toggleVoice} aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}>{listening ? <MicOff size={16} /> : <Mic size={16} />}<span>{listening ? 'Stop' : 'Dictate'}</span></button>
          </div>
          <span className="character-count">{message.length} characters</span>
        </div>
        {voiceStatus && <p className="voice-status" aria-live="polite">{voiceStatus}</p>}
        <button className="button button-primary create-draft" onClick={createDraft} disabled={loading || !message.trim()}>{loading ? <><span className="spinner" /> Drafting with AI…</> : <><WandSparkles size={17} /> {parsed ? 'Refresh AI draft' : 'Draft order with AI'} <ArrowRight size={16} /></>}</button>
        {error && <p role="alert" className="form-error">{error}</p>}
        <p className="private-note"><span><Check size={12} /></span> AI only prepares a draft. You review it; nothing is sent or ordered automatically.</p>
      </section>

      <section className={`panel parsed-panel ${parsed ? 'parsed-ready' : ''}`}>
        <div className="panel-heading"><div><span className="step-overline">STEP 2 · REVIEW YOUR DRAFT</span><h2>Your line items <span className="item-count">{items.length}</span></h2><p>Confirm products, pack sizes, quantities, and units.</p></div>{parsed && <span className="draft-label"><Check size={13} /> Review needed</span>}</div>
        {!parsed ? <div className="draft-placeholder"><div className="placeholder-icon"><Sparkles size={20} /></div><b>Your order, made clear.</b><p>Dictate or type your message and ask AI to draft editable line items, or enter them yourself.</p><button className="add-line-button" type="button" onClick={addManualItem}><Plus size={14} /> Add line item manually</button></div> : <>
          <div className="line-items-table">
            <div className="line-items-head"><span>BRAND &amp; PRODUCT</span><span>PACK SIZE</span><span>QTY</span></div>
            {items.map(item => <div className={`line-item-row ${item.uncertain ? 'uncertain-row' : ''}`} key={item.id}>
              <div className="line-brand">
                <label className="sr-only" htmlFor={`brand-${item.id}`}>Brand</label>
                <input id={`brand-${item.id}`} value={item.brand} placeholder="Brand" onChange={event => updateItem(item.id, 'brand', event.target.value)} />
                <label className="sr-only" htmlFor={`product-${item.id}`}>Product</label>
                <input id={`product-${item.id}`} value={item.product} placeholder="Product" onChange={event => updateItem(item.id, 'product', event.target.value)} />
                {item.uncertain && <small>{item.clarification || 'Please confirm product or pack details'}</small>}
                {item.confidence !== undefined && <span className="confidence-label">AI confidence {Math.round(item.confidence * 100)}%</span>}
              </div>
              <div><label className="sr-only" htmlFor={`pack-${item.id}`}>Pack size</label><input id={`pack-${item.id}`} className={item.uncertain ? 'pack-uncertain' : ''} value={item.pack} placeholder="Confirm pack size" onChange={event => updateItem(item.id, 'pack', event.target.value)} /></div>
              <div className="quantity-control"><label className="sr-only" htmlFor={`qty-${item.id}`}>Quantity</label><input id={`qty-${item.id}`} type="number" min="1" value={item.quantity} onChange={event => updateItem(item.id, 'quantity', Number(event.target.value))} /><label className="sr-only" htmlFor={`unit-${item.id}`}>Unit</label><input id={`unit-${item.id}`} value={item.unit} onChange={event => updateItem(item.id, 'unit', event.target.value)} /></div>
            </div>)}
          </div>
          <button className="add-line-button" onClick={() => setItems(current => [...current, { id: `manual-${Date.now()}`, brand: '', product: '', pack: '', quantity: '', unit: '', uncertain: true }])}><Plus size={14} /> Add another item</button>
        </>}
      </section>
    </div>

    {parsed && <>
      <div className="review-message"><span className="review-message-icon"><span className="tiny-message-icon">“</span></span><div><small>ORDER DETAILS · KEEP FOR REVIEW</small><p>“{message || items.map(item => `${item.quantity} ${item.unit} ${item.brand} ${item.product} ${item.pack}`.trim()).join(', ')}”</p></div><button className="text-button" onClick={() => setParsed(false)}><RotateCcw size={13} /> Edit</button></div>
      <section className="panel supplier-select-panel">
        <div className="panel-heading"><div><span className="step-overline">STEP 3 · CHOOSE WHO TO ASK</span><h2>Your suppliers <span className="item-count">{selected.length} selected</span></h2><p>Only your selected suppliers receive this request.</p></div><button className="text-button" onClick={() => setSelected(selected.length === supplierOptions.length ? [] : supplierOptions.map(supplier => supplier._id || supplier.id))}>{selected.length === supplierOptions.length ? 'Clear all' : 'Select all'}</button></div>
        {suppliersLoading && <p className="messages-loading" aria-live="polite">Loading your supplier list…</p>}
        {!suppliersLoading && !supplierOptions.length && <div className="messages-empty"><span className="supplier-empty-icon">+</span><b>No suppliers in your network yet</b><span>Add existing supplier records to the backend before requesting quotes.</span></div>}
        {!!supplierOptions.length && <div className="supplier-select-grid">{supplierOptions.map(supplier => {
          const id = supplier._id || supplier.id
          return <label className={`supplier-choice ${selected.includes(id) ? 'selected' : ''}`} key={id}>
            <input type="checkbox" checked={selected.includes(id)} onChange={() => toggleSupplier(id)} />
            <span className={`supplier-dot ${supplier.color}-dot`}>{supplier.initials}</span>
            <span className="supplier-choice-name"><b>{supplier.name}</b><small>{supplier.location} · Existing supplier</small></span>
            <span className="check-box"><Check size={13} /></span>
            {demoMode && selected.includes(id) && supplier.retailers?.length > 0 && <span className="supplier-trusted-retailer" onClick={event => event.stopPropagation()}>
              <span>Connected retailer identity (for auto-quote rules)</span>
              <select aria-label={`Retailer identity for ${supplier.name}`} value={retailerSelections[id] || ''} onChange={event => setRetailerSelections(current => ({ ...current, [id]: event.target.value }))}>
                <option value="">Not linked to an imported retailer</option>
                {supplier.retailers.map(retailer => <option value={retailer.id} key={retailer.id}>{retailer.name || `${retailer.phone.slice(0, 5)}•••••`}</option>)}
              </select>
            </span>}
          </label>
        })}</div>}
        <div className="send-rfq-row"><div><b>Ready to request quotes?</b><p>{demoMode ? 'Demo supplier data · this request will not be sent.' : 'No order is placed until you review and approve.'}</p></div><button className="button button-primary" disabled={suppliersLoading || !selected.length || !canSend || loading} onClick={sendRfq}>{loading ? 'Sending…' : suppliersLoading ? 'Loading suppliers…' : <><Send size={16} /> {demoMode ? 'Try demo comparison' : `Send RFQ to ${selected.length} suppliers`} <ArrowRight size={15} /></>}</button></div>
        {!canSend && <p className="incomplete-order-note">Complete all line item fields, including any uncertain pack sizes, before continuing.</p>}
      </section>
    </>}
  </div>
}
