import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowRight, BadgeCheck, Bell, Boxes, Check, CircleDollarSign, Clock3, ExternalLink, FileSpreadsheet, Inbox, LockKeyhole, LogOut, MapPin, Package, PackageOpen, Phone, Send, ShieldCheck, Sparkles, Star, Tag, Timer, Truck, Upload, UserPlus, X, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand, PageHeading, StatusBadge } from '../components/Shared'
import NotificationBell from '../components/NotificationBell'
import ResetDemoButton from '../components/ResetDemoButton'
import { apiClient } from '../api/client'
import { useDemoState } from '../hooks/useDemoState'
import { useDemoAuth } from '../auth/DemoAuthContext'
import { formatINR } from '../data/mockData'
import SupplierOnboarding from '../components/SupplierOnboarding'
import SupplierCatalogue from '../components/SupplierCatalogue'
import SupplierPricingControls from '../components/SupplierPricingControls'
import SupplierFulfillment from '../components/SupplierFulfillment'
import SupplierMarket from './SupplierMarket'
import SupplierAnalytics from './SupplierAnalytics'
import SupplierTrust from './SupplierTrust'
import Platform from './Platform'
import { LanguageSelect } from '../i18n/LocaleContext'
import './Supplier.css'
import './SupplierContacts.css'

const initialPrices = []
const initialMoq = []
const localDate = value => value ? new Date(value).toISOString().slice(0, 10) : ''
const defaultLineStatus = (product, listedProduct) => !listedProduct || !listedProduct.stock
  ? { stockStatus: 'unavailable', availableQuantity: 0 }
  : { stockStatus: listedProduct.stock < product.quantity ? 'partial' : 'available', availableQuantity: listedProduct.stock }

export default function Supplier({ retailer = false }) {
  const [tab, setTab] = useState(retailer ? 'contacts' : 'inbox')
  const [selectedSupplierSlug, setSelectedSupplierSlug] = useState('sharma')
  const [selected, setSelected] = useState(false)
  const [sent, setSent] = useState(false)
  const [prices, setPrices] = useState(initialPrices)
  const [moq, setMoq] = useState(initialMoq)
  const [lineDetails, setLineDetails] = useState([])
  const [freight, setFreight] = useState('')
  const [gst, setGst] = useState('')
  const [discount, setDiscount] = useState('')
  const [deliveryLabel, setDeliveryLabel] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [catalogue, setCatalogue] = useState([])
  const [schemes, setSchemes] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [contactDrafts, setContactDrafts] = useState({})
  const [bookDrafts, setBookDrafts] = useState({})
  const [bookForm, setBookForm] = useState({ supplierSlug: '', name: '', phone: '', whatsappPhone: '', notes: '', preferred: false, priority: '1' })
  const [showBookForm, setShowBookForm] = useState(false)
  const [supplierResponse, setSupplierResponse] = useState({ status: 'requested' })
  const [autoQuoteDraft, setAutoQuoteDraft] = useState(null)
  const [counterReason, setCounterReason] = useState('')
  const [now, setNow] = useState(Date.now())
  const { state, error: stateLoadError, refresh } = useDemoState()
  const { signOut } = useDemoAuth()
  const initializedDataRef = useRef(false)
  const initializedBookRef = useRef(false)
  const quoteLoadedRef = useRef('')
  const order = state?.order
  const selectedSupplier = suppliers.find(supplier => supplier.slug === selectedSupplierSlug)
  const retailerTotal = useMemo(() => prices.reduce((total, price, index) => total + Number(price || 0) * (order?.items?.[index]?.quantity || 0), 0), [order, prices])

  useEffect(() => {
    if (!state) return
    setSuppliers(state.suppliers)
    setCatalogue(state.products)
    setSchemes(state.schemes || [])
    if (!initializedDataRef.current) {
      setContactDrafts(Object.fromEntries(state.suppliers.map(supplier => [supplier.slug, { phone: supplier.phone || '', whatsappPhone: supplier.whatsappPhone || '' }])))
      initializedDataRef.current = true
    }
    if (!initializedBookRef.current && Array.isArray(state.retailerSuppliers)) {
      setBookDrafts(Object.fromEntries(state.retailerSuppliers.map(entry => [entry.id, {
        notes: entry.notes || '',
        preferred: Boolean(entry.preferred),
        priority: String(entry.priority || 1),
      }])))
      initializedBookRef.current = true
    }
    const activeQuote = state.order.quotes.find(quote => quote.id === selectedSupplierSlug)
    const quoteKey = `${selectedSupplierSlug}:${state.order.createdAt}:${activeQuote?.quoteTime || ''}:${state.order.supplierResponses?.[selectedSupplierSlug]?.updatedAt || ''}`
    if (quoteLoadedRef.current === quoteKey) return
    quoteLoadedRef.current = quoteKey
    const existingQuote = state.order.quotes.find(quote => quote.id === selectedSupplierSlug)
    if (existingQuote) {
      setPrices(existingQuote.prices)
      setMoq(existingQuote.moq)
      setFreight(existingQuote.freight)
      setGst(existingQuote.gst)
      setDiscount(existingQuote.discount)
      setDeliveryLabel(existingQuote.delivery)
      setDeliveryDate(existingQuote.deliveryDate?.slice(0, 10) || '')
      setPaymentTerms(existingQuote.terms)
      setValidUntil(existingQuote.validUntil?.slice(0, 10) || '')
      setLineDetails(existingQuote.lineDetails?.map((line, index) => ({
        ...defaultLineStatus(state.order.items[index], state.products.find(product => product.id === state.order.items[index].id)),
        ...line,
        deliveryDate: localDate(line.deliveryDate || existingQuote.deliveryDate),
      })) || state.order.items.map(item => ({
        ...defaultLineStatus(item, state.products.find(product =>
          `${product.brand}|${product.product}|${product.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        )),
        deliveryDate: localDate(existingQuote.deliveryDate),
      })))
      setSent(true)
    } else {
      setPrices(state.order.items.map(() => ''))
      setMoq(state.order.items.map(() => ''))
      setFreight('')
      setGst('')
      setDiscount('')
      setDeliveryLabel('')
      setDeliveryDate('')
      setPaymentTerms('')
      setValidUntil('')
      setLineDetails(state.order.items.map(item => ({
        ...(state.products.find(product =>
          `${product.brand}|${product.product}|${product.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        ) ? defaultLineStatus(item, state.products.find(product =>
          `${product.brand}|${product.product}|${product.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        )) : { stockStatus: '', availableQuantity: '' }),
        deliveryDate: '',
      })))
      setSent(false)
    }
  }, [state, selectedSupplierSlug])

  useEffect(() => {
    if (!order) return undefined
    if (!order.items.length || !order.supplierSlugs.includes(selectedSupplierSlug)) {
      setSupplierResponse({ status: 'requested' })
      setAutoQuoteDraft(null)
      return undefined
    }
    let active = true
    apiClient.demo.supplierRfq(order.id, selectedSupplierSlug).then(async response => {
      if (!active) return
      setSupplierResponse(response.response)
      setAutoQuoteDraft(response.autoQuoteDraft)
      const currentQuote = response.order.quotes.find(quote => quote.id === selectedSupplierSlug)
      if (currentQuote || !response.order.items.length) return
      const pricing = await apiClient.demo.supplierPricing(selectedSupplierSlug)
      if (!active) return
      const control = pricing.pricingControl
      const retailerRule = control.retailerRules[response.retailerId] || { tier: 'B', paymentTerms: 'inherit' }
      const tier = control.tiers[retailerRule.tier]
      const draft = response.autoQuoteDraft
      const initialLineDetails = response.order.items.map((item, index) => {
        const product = catalogue.find(candidate =>
          `${candidate.brand}|${candidate.product}|${candidate.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        )
        return draft?.lineDetails?.[index] || {
          ...(product ? defaultLineStatus(item, product) : { stockStatus: '', availableQuantity: '' }),
          deliveryDate: '',
        }
      })
      const itemPrices = draft?.prices || response.order.items.map(item => {
        const product = catalogue.find(candidate =>
          `${candidate.brand}|${candidate.product}|${candidate.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        )
        return product ? Math.round(product.price * (1 + tier.priceAdjustmentPercent / 100) * 100) / 100 : ''
      })
      setPrices(itemPrices)
      setMoq(draft?.moq || response.order.items.map(item => {
        const product = catalogue.find(candidate =>
          `${candidate.brand}|${candidate.product}|${candidate.pack}`.toLowerCase() === `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
        )
        return `${(product && control.productMinimums[product.id]) || 1} ${item.unit}`
      }))
      setLineDetails(initialLineDetails)
      setFreight(draft?.freight ?? '')
      setPaymentTerms(draft?.paymentTerms || '')
      setAutoQuoteDraft(draft)
    }).catch(loadError => {
      if (active) setError(loadError.message)
    })
    return () => { active = false }
  }, [order?.id, order?.createdAt, selectedSupplierSlug])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  function updateLineDetail(index, key, value) {
    setLineDetails(current => current.map((line, lineIndex) => lineIndex === index
      ? { ...line, [key]: key === 'availableQuantity' ? Number(value) : value }
      : line))
  }

  async function saveContact(slug) {
    setError('')
    try {
      const updated = await apiClient.demo.updateSupplier(slug, contactDrafts[slug])
      setSuppliers(current => current.map(supplier => supplier.slug === slug ? updated : supplier))
      setNotice(`${updated.name} contact details saved to both demo accounts.`)
    } catch (saveError) {
      setError(saveError.message)
    }
  }

  async function addSupplierToBook(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const entry = await apiClient.demo.addRetailerSupplier({
        ...(bookForm.supplierSlug ? { supplierSlug: bookForm.supplierSlug } : {
          name: bookForm.name,
          phone: bookForm.phone,
          whatsappPhone: bookForm.whatsappPhone || bookForm.phone,
          preferred: bookForm.preferred,
          priority: Number(bookForm.priority),
        }),
        preferred: bookForm.preferred,
        priority: Number(bookForm.priority),
        notes: bookForm.notes,
      })
      setBookDrafts(current => ({ ...current, [entry.id]: {
        notes: entry.notes || '',
        preferred: Boolean(entry.preferred),
        priority: String(entry.priority || bookForm.priority || 1),
      } }))
      setBookForm({ supplierSlug: '', name: '', phone: '', whatsappPhone: '', notes: '', preferred: false, priority: String((state?.retailerSuppliers?.length || 0) + 1) })
      setShowBookForm(false)
      setNotice(`${entry.name || entry.supplier?.name} added to your supplier book.`)
      await refresh()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function saveSupplierBookEntry(entry) {
    const draft = bookDrafts[entry.id] || entry
    setError('')
    setSaving(true)
    try {
      await apiClient.demo.updateRetailerSupplier(entry.id, {
        notes: draft.notes || '',
        preferred: Boolean(draft.preferred),
        priority: Number(draft.priority),
      })
      setNotice(`${entry.name || entry.supplier?.name} details saved.`)
      await refresh()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  function inviteSupplierUrl(entry) {
    const inviteUrl = `${window.location.origin}/login?role=supplier&next=%2Fsupplier`
    const text = `Hi${entry.name ? ` ${entry.name}` : ''}, I use OrderBridge to share and compare wholesale quotes with my existing suppliers. You can explore the supplier demo here: ${inviteUrl} (prototype link; no account or invitation is created automatically).`
    return `https://wa.me/?text=${encodeURIComponent(text)}`
  }

  async function sendQuote() {
    if (!order) return
    if (prices.some(price => price === '' || !Number.isFinite(Number(price)) || Number(price) < 0) ||
      moq.some(value => !value?.trim()) ||
      !deliveryLabel.trim() || !deliveryDate || !paymentTerms.trim() || !validUntil ||
      [freight, gst, discount].some(value => value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) ||
      lineDetails.some(line => !['available', 'partial', 'unavailable'].includes(line.stockStatus) ||
        !Number.isInteger(Number(line.availableQuantity)) || Number(line.availableQuantity) < 0 || !line.deliveryDate)) {
      setError('Complete each item’s price, MOQ, stock, and delivery date, then enter delivery, charges, terms, and quote validity.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.sendQuote(order.id, selectedSupplierSlug, {
        prices: prices.map(Number),
        moq,
        freight: Number(freight),
        gst: Number(gst),
        discount: Number(discount),
        deliveryLabel,
        deliveryDate,
        paymentTerms,
        validUntil,
        lineDetails,
      })
      setSent(true)
      setNotice(`Quote sent as ${selectedSupplier?.name || 'supplier'}. The retailer comparison will update automatically.`)
      await refresh()
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setSaving(false)
    }
  }

  async function rejectRequest() {
    if (!order) return
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.rejectRfq(order.id, selectedSupplierSlug, counterReason)
      setNotice('Request declined. The retailer has been notified.')
      setCounterReason('')
      await refresh()
    } catch (rejectError) {
      setError(rejectError.message)
    } finally {
      setSaving(false)
    }
  }

  async function extendExpiry() {
    if (!order) return
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.extendQuote(order.id, selectedSupplierSlug, 24)
      setNotice('The expiry was extended by 24 hours and the retailer was notified.')
      await refresh()
    } catch (extendError) {
      setError(extendError.message)
    } finally {
      setSaving(false)
    }
  }

  async function respondToCounter(action) {
    if (!order) return
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.respondCounterOffer(order.id, selectedSupplierSlug, { action, prices: prices.map(Number) })
      setNotice(action === 'floor' ? 'Your saved floor prices were sent to the retailer.' : `Counter-offer ${action === 'reject' ? 'declined' : 'accepted'}.`)
      await refresh()
    } catch (responseError) {
      setError(responseError.message)
    } finally {
      setSaving(false)
    }
  }

  const isSupplierRequested = Boolean(order?.supplierSlugs?.includes(selectedSupplierSlug))
  const selectedSupplierHasQuote = Boolean(order?.quotes?.some(quote => quote.id === selectedSupplierSlug))
  const activeQuote = order?.quotes?.find(quote => quote.id === selectedSupplierSlug)
  const supplierOrderClosed = ['approved', 'preparing', 'ready_for_pickup', 'received', 'confirmed', 'packed', 'dispatched', 'delivered'].includes(order?.status)
  const canViewOrder = Boolean(order?.items?.length) && isSupplierRequested && (!supplierOrderClosed || order?.chosenSupplierSlug === selectedSupplierSlug)
  const supplierInboxTotal = canViewOrder && !selectedSupplierHasQuote ? 1 : 0
  const itemCount = order?.items?.length || 0
  const supplierOrderStatus = order?.status === 'delivered' ? 'Delivered'
    : order?.status === 'dispatched' ? 'Dispatched'
      : order?.status === 'packed' ? 'Packed'
        : order?.status === 'confirmed' ? 'Confirmed'
          : order?.status === 'received' ? 'Received'
          : order?.status === 'approved' ? 'Approved'
            : order?.status === 'preparing' || order?.status === 'ready_for_pickup' ? 'In progress'
              : selectedSupplierHasQuote || order?.status === 'quotes_ready' ? 'Quotes ready' : 'Awaiting quotes'
  const quoteEditingClosed = supplierOrderClosed
  const lowStockProducts = catalogue.filter(product => !product.inStock || product.stock < 35)
  const activeSupplierOrder = order?.chosenSupplierSlug === selectedSupplierSlug && ['approved', 'confirmed', 'packed', 'dispatched', 'delivered', 'preparing', 'ready_for_pickup'].includes(order.status)
  const overviewStats = [
    { label: 'Requests to review', value: supplierInboxTotal, detail: supplierInboxTotal ? 'A retailer is waiting for your quote' : 'No reply needed right now', icon: Inbox, tone: 'orange' },
    { label: 'Orders to fulfil', value: activeSupplierOrder ? '1' : '0', detail: activeSupplierOrder ? `${order.reference} · ${supplierOrderStatus}` : 'No approved orders to prepare', icon: BadgeCheck, tone: 'green' },
    { label: 'Low-stock products', value: lowStockProducts.length, detail: lowStockProducts.length ? 'Review availability before quoting' : 'Stock levels look good', icon: CircleDollarSign, tone: 'purple' },
    { label: 'Catalogue products', value: catalogue.length, detail: 'Prices and available stock', icon: Boxes, tone: 'blue' },
  ]
  const nextStep = order?.status === 'delivered' && order?.chosenSupplierSlug === selectedSupplierSlug
    ? { title: 'Delivery proof shared', detail: `${order.reference} is delivered. The retailer can review the proof and confirm receipt.`, action: 'View delivery proof', tab: 'fulfillment', icon: BadgeCheck }
    : activeSupplierOrder
    ? { title: 'Prepare the retailer’s approved order', detail: `${order.reference} is approved. Confirm, pack, and record dispatch details in the fulfilment workspace.`, action: 'Open fulfilment', tab: 'fulfillment', icon: BadgeCheck }
    : !isSupplierRequested && lowStockProducts.length
    ? { title: 'Review products with low stock', detail: `${lowStockProducts.length} catalogue ${lowStockProducts.length === 1 ? 'product needs' : 'products need'} an availability update. Keep stock accurate before your next retailer quote.`, action: 'Update stock', tab: 'catalogue', icon: Boxes }
    : !isSupplierRequested
    ? { title: 'Keep your catalogue ready', detail: 'There is no RFQ for this account right now. Retailers send requests to wholesalers they already work with.', action: 'Update catalogue', tab: 'catalogue', icon: Package }
    : supplierOrderClosed
      ? { title: order?.chosenSupplierSlug === selectedSupplierSlug ? 'Order approved by the retailer' : 'This request is now closed', detail: order?.chosenSupplierSlug === selectedSupplierSlug ? 'Share progress updates so the retailer knows when the order is ready for pickup.' : 'The retailer has finished reviewing this request. You can still keep your catalogue up to date.', action: order?.chosenSupplierSlug === selectedSupplierSlug ? 'View order progress' : 'Open catalogue', tab: order?.chosenSupplierSlug === selectedSupplierSlug ? 'inbox' : 'catalogue', icon: order?.chosenSupplierSlug === selectedSupplierSlug ? Check : Package }
      : selectedSupplierHasQuote
        ? { title: 'Your quote is with the retailer', detail: 'They can now compare your prices and terms with their other existing suppliers.', action: 'View your quote', tab: 'inbox', icon: Check }
        : { title: 'A new request is ready for you', detail: 'Review the requested products, enter your prices and terms, then send your quote to the retailer.', action: 'Review request', tab: 'inbox', icon: Send }
  const emptyRequestTitle = selectedSupplierHasQuote && supplierOrderClosed && order?.chosenSupplierSlug !== selectedSupplierSlug
    ? 'The retailer selected another supplier'
    : supplierOrderClosed
      ? 'This request is closed'
      : isSupplierRequested
        ? 'You’re all caught up'
        : 'No request for this supplier'
  const pendingCounterOffer = activeQuote?.counterOffer
  const expiryTime = activeQuote?.validUntil || order?.expiresAt
  const expiryRemaining = expiryTime ? Math.max(0, Date.parse(expiryTime) - now) : 0
  const expiryLabel = expiryRemaining > 0
    ? `${Math.floor(expiryRemaining / 3600000)}h ${Math.floor((expiryRemaining % 3600000) / 60000)}m remaining`
    : 'Expired'
  const emptyRequestMessage = selectedSupplierHasQuote && supplierOrderClosed && order?.chosenSupplierSlug !== selectedSupplierSlug
    ? 'Thanks for sharing your quote. The retailer has completed this order decision.'
    : supplierOrderClosed
      ? 'The retailer has completed this order. Check back when a new request arrives.'
      : isSupplierRequested
        ? 'There are no new requests to review right now. Your catalogue is ready whenever the next one arrives.'
        : 'This retailer sent the current request to other wholesalers. Requests only appear here when your account is selected.'

  return <div className={`supplier-page ${retailer ? 'supplier-in-app' : ''}`}>
    {retailer
      ? <PageHeading eyebrow="YOUR NETWORK" title="Your suppliers" description="Manage contact details for the wholesalers you already work with." action={<Link to="/app/new-order" className="button button-primary">Create an order <ArrowRight size={15} /></Link>} />
      : <header className="supplier-header"><Brand /><div className="supplier-header-actions"><LanguageSelect /><ResetDemoButton compact /><NotificationBell recipient="supplier" /><Link to="/login?role=buyer" className="supplier-switch-link">Buyer demo <ArrowRight size={13} /></Link><button type="button" className="workspace-signout supplier-signout" onClick={signOut}><LogOut size={14} /><span>Sign out</span></button><span className="supplier-demo-tag">SUPPLIER DEMO</span></div></header>}

    {!retailer && <>
      <section className="supplier-welcome">
        <div className="supplier-welcome-copy"><span className="eyebrow"><Sparkles size={12} /> YOUR SUPPLIER WORKSPACE</span><h1>Welcome, {selectedSupplier?.name || 'Supplier'}.</h1><p>Your home for retailer requests, quotes, and catalogue updates.</p><Link className="supplier-video-link" to="/#walkthrough">Watch the supplier walkthrough <ArrowRight size={13} /></Link></div>
        <div className="supplier-user"><span className={`supplier-dot ${selectedSupplier?.color || 'blue'}-dot`}>{selectedSupplier?.initials || 'S'}</span><div><b>{selectedSupplier?.name || 'Supplier account'}</b><small>{selectedSupplier?.location ? `${selectedSupplier.location}, Mumbai` : 'Business profile not completed'}</small></div><label className="sr-only" htmlFor="supplier-demo-account">Switch supplier demo account</label><select id="supplier-demo-account" className="supplier-account-select" value={selectedSupplierSlug} onChange={event => { setSelectedSupplierSlug(event.target.value); setSent(false) }}>{suppliers.map(supplier => <option value={supplier.slug} key={supplier.slug}>{supplier.name}</option>)}</select><button className="supplier-manage-stock" onClick={() => setTab('catalogue')}><Boxes size={14} /> Manage products &amp; stock <ArrowRight size={13} /></button><span className="status-badge badge-blue"><i /> Demo account</span></div>
      </section>
      <section className="supplier-overview" aria-label="Supplier overview">
        {overviewStats.map(({ label, value, detail, icon: Icon, tone }, index) => <article className={`supplier-stat supplier-stat-${tone}`} key={label} style={{ '--supplier-card-index': index }}><span className="supplier-stat-icon"><Icon size={18} /></span><div><span className="supplier-stat-label">{label}</span><strong>{value}</strong><small>{detail}</small></div></article>)}
      </section>
      <section className="supplier-next-step">
        <div className="supplier-next-icon"><nextStep.icon size={20} /></div>
        <div className="supplier-next-copy"><span className="eyebrow">YOUR NEXT STEP</span><h2>{nextStep.title}</h2><p>{nextStep.detail}</p></div>
        <button className="button button-secondary supplier-next-action" onClick={() => setTab(nextStep.tab)}>{nextStep.action}<ArrowRight size={15} /></button>
        <div className="supplier-next-progress" aria-label="Request workflow: review, quote, order update"><span className={isSupplierRequested ? 'complete' : ''}><i>1</i>Review</span><b /><span className={selectedSupplierHasQuote ? 'complete' : ''}><i>2</i>Quote</span><b /><span className={supplierOrderClosed && order?.chosenSupplierSlug === selectedSupplierSlug ? 'complete' : ''}><i>3</i>Order update</span></div>
      </section>
    </>}

    {error && <p role="alert" className="form-error supplier-form-error">{error}</p>}
    {notice && <p role="status" className="supplier-save-notice"><Check size={14} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={14} /></button></p>}

    <div className="supplier-tabs" role="tablist" aria-label={retailer ? 'Supplier management' : 'Supplier workspace'}>
      {!retailer && <button role="tab" aria-selected={tab === 'inbox'} className={tab === 'inbox' ? 'active' : ''} onClick={() => setTab('inbox')}><Inbox size={16} /> Incoming RFQs <span>{supplierInboxTotal}</span></button>}
      {!retailer && <button role="tab" aria-selected={tab === 'fulfillment'} className={tab === 'fulfillment' ? 'active' : ''} onClick={() => setTab('fulfillment')}><Truck size={16} /> Orders &amp; fulfilment</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'onboarding'} className={tab === 'onboarding' ? 'active' : ''} onClick={() => setTab('onboarding')}><BadgeCheck size={16} /> Get started</button>}
      {retailer && <button role="tab" aria-selected={tab === 'contacts'} className={tab === 'contacts' ? 'active' : ''} onClick={() => setTab('contacts')}><Phone size={16} /> Supplier contacts <span>{suppliers.length}</span></button>}
      {!retailer && <button role="tab" aria-selected={tab === 'catalogue'} className={tab === 'catalogue' ? 'active' : ''} onClick={() => setTab('catalogue')}><Package size={16} /> My catalogue</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'pricebook'} className={tab === 'pricebook' ? 'active' : ''} onClick={() => setTab('pricebook')}><Tag size={16} /> Price list tools</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'pricing'} className={tab === 'pricing' ? 'active' : ''} onClick={() => setTab('pricing')}><LockKeyhole size={16} /> Pricing &amp; terms</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'market'} className={tab === 'market' ? 'active' : ''} onClick={() => setTab('market')}><Boxes size={16} /> Market &amp; growth</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'analytics'} className={tab === 'analytics' ? 'active' : ''} onClick={() => setTab('analytics')}><Activity size={16} /> Analytics &amp; insights</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'trust'} className={tab === 'trust' ? 'active' : ''} onClick={() => setTab('trust')}><ShieldCheck size={16} /> Trust &amp; reputation</button>}
      {!retailer && <button role="tab" aria-selected={tab === 'platform'} className={tab === 'platform' ? 'active' : ''} onClick={() => setTab('platform')}><Activity size={16} /> Platform</button>}
    </div>

    {retailer ? <section className="panel supplier-contacts-panel supplier-book-panel">
      <div className="panel-heading">
        <div><h2>Your wholesaler book</h2><p>Keep the suppliers you already know together. Choose your preferred partner and priority; you approve every order.</p></div>
        <button type="button" className="button button-primary" onClick={() => setShowBookForm(value => !value)}><UserPlus size={15} />{showBookForm ? 'Close' : 'Add supplier'}</button>
      </div>
      {showBookForm && <form className="supplier-book-add" onSubmit={addSupplierToBook}>
        <div className="supplier-book-add-heading"><b>Add a wholesaler</b><span>Choose a connected demo business or save a local contact and invite them yourself.</span></div>
        <label>Known demo supplier<select value={bookForm.supplierSlug} onChange={event => setBookForm(current => ({ ...current, supplierSlug: event.target.value }))}><option value="">Add a new contact instead</option>{suppliers.filter(supplier => !(state?.retailerSuppliers || []).some(entry => entry.supplierSlug === supplier.slug)).map(supplier => <option value={supplier.slug} key={supplier.slug}>{supplier.name} · {supplier.location}</option>)}</select></label>
        {!bookForm.supplierSlug && <div className="supplier-book-add-row">
          <label>Wholesaler name<input required maxLength={120} value={bookForm.name} onChange={event => setBookForm(current => ({ ...current, name: event.target.value }))} placeholder="Business name" /></label>
          <label>Mobile number<input required type="tel" inputMode="tel" autoComplete="tel" value={bookForm.phone} onChange={event => setBookForm(current => ({ ...current, phone: event.target.value }))} placeholder="+91 98765 43210" /></label>
          <label>WhatsApp number (optional)<input type="tel" inputMode="tel" value={bookForm.whatsappPhone} onChange={event => setBookForm(current => ({ ...current, whatsappPhone: event.target.value }))} placeholder="Same as mobile if blank" /></label>
        </div>}
        <div className="supplier-book-add-row supplier-book-preferences">
          <label>Priority order<input required type="number" min="1" max="100" value={bookForm.priority} onChange={event => setBookForm(current => ({ ...current, priority: event.target.value }))} /></label>
          <label className="supplier-book-preferred"><input type="checkbox" checked={bookForm.preferred} onChange={event => setBookForm(current => ({ ...current, preferred: event.target.checked }))} /> Mark as preferred</label>
        </div>
        <label>Notes<textarea rows="2" maxLength="500" value={bookForm.notes} onChange={event => setBookForm(current => ({ ...current, notes: event.target.value }))} placeholder="Delivery preferences, contact person, or other reminders" /></label>
        <div className="supplier-book-add-actions"><button type="submit" className="button button-primary" disabled={saving}><Check size={14} />{saving ? 'Saving…' : 'Add to supplier book'}</button><span>Invite links open a pre-filled message for you to review; nothing is sent automatically.</span></div>
      </form>}
      {state?.retailerSuppliers?.length ? <div className="supplier-book-list">{state.retailerSuppliers.map(entry => {
        const supplier = entry.supplier
        const draft = bookDrafts[entry.id] || { notes: entry.notes || '', preferred: Boolean(entry.preferred), priority: String(entry.priority || 1) }
        const paymentTermsLabels = { advance: 'Advance', net7: '7 days credit', net15: '15 days credit' }
        const details = supplier ? [
          ['Delivery days', entry.terms.deliveryDays.length ? entry.terms.deliveryDays.join(', ') : 'Not set'],
          ['Minimum order', entry.terms.minimumOrderValue ? formatINR(entry.terms.minimumOrderValue) : 'Not set'],
          ['Freight', entry.terms.freightType === 'flat' ? formatINR(entry.terms.freightFee) : entry.terms.freightType === 'free_above' ? `Free above ${formatINR(entry.terms.freeFreightAbove)}` : entry.terms.freightType === 'free' ? 'Free' : 'Confirm with supplier'],
          ['Credit terms', paymentTermsLabels[entry.terms.paymentTerms] || entry.terms.paymentTerms || 'Confirm with supplier'],
        ] : []
        const scorecard = entry.scorecard
        return <article className="supplier-book-card" key={entry.id}>
          <div className="supplier-book-card-heading">
            <div className={`supplier-dot ${supplier?.color || 'blue'}-dot`}>{supplier?.initials || entry.name.slice(0, 2).toUpperCase()}</div>
            <div className="supplier-contact-heading"><b>{entry.name || supplier?.name}</b><small>{supplier ? `${supplier.location}, Mumbai · Connected demo supplier` : 'Saved contact · Not connected to OrderBridge yet'}</small></div>
            <div className="supplier-book-badges">
              {draft.preferred && <span className="supplier-book-badge preferred"><Star size={12} fill="currentColor" /> Preferred</span>}
              {scorecard?.verified && <span className="supplier-book-badge verified"><BadgeCheck size={12} /> Verified</span>}
              {scorecard?.fastResponder && <span className="supplier-book-badge fast"><Clock3 size={12} /> Fast responder</span>}
              {!supplier && <span className="supplier-book-badge pending">Invite pending</span>}
            </div>
          </div>
          <div className="supplier-book-contact-row">
            <span><Phone size={13} /> {entry.phone || supplier?.phone || 'No phone number'}</span>
            {entry.phone && <a className="contact-call-link" href={`tel:${entry.phone.replace(/[^\d+]/g, '')}`}><Phone size={12} /> Call</a>}
            {supplier?.location && <span><MapPin size={13} /> {supplier.location}, Mumbai</span>}
            {supplier?.profile?.pincodes?.length > 0 && <span>Serves {supplier.profile.pincodes.join(', ')}</span>}
            <a className="supplier-book-invite" href={inviteSupplierUrl(entry)} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Invite via WhatsApp</a>
          </div>
          {supplier && <div className="supplier-book-scorecard" aria-label={`${entry.name} supplier scorecard`}>
            <div><small>On-time</small><b>{scorecard.onTimePercent == null ? 'No history' : `${scorecard.onTimePercent}%`}</b></div>
            <div><small>Response speed</small><b>{scorecard.responseLabel || 'No history'}</b></div>
            <div><small>Fill rate</small><b>{scorecard.fillRate == null ? 'No history' : `${scorecard.fillRate}%`}</b></div>
            <div><small>Price stability</small><b>{scorecard.priceStability == null ? 'No history' : `${scorecard.priceStability}%`}</b></div>
          </div>}
          {supplier && <div className="supplier-book-terms">
            <div className="supplier-book-section-title"><b>Terms &amp; service</b>{entry.terms.cutoffTime && <small>Order cut-off {entry.terms.cutoffTime}</small>}</div>
            <div>{details.map(([label, value]) => <span key={label}><small>{label}</small><b>{value}</b></span>)}</div>
          </div>}
          {supplier && <div className="supplier-book-pricelist">
            <div className="supplier-book-section-title"><b>Shared price list</b><small>{entry.sharedPriceList ? `${entry.sharedPriceList.length} products shared` : 'Only visible when this supplier shares a list'}</small></div>
            {entry.sharedPriceList ? <div className="supplier-book-prices">
              {entry.sharedPriceList.map(product => <div key={product.id}><span><b>{product.brand} {product.product}</b><small>{product.pack} · MOQ {product.moq || 'Not set'}</small></span><strong>{formatINR(product.price)}</strong></div>)}
            </div> : <p className="supplier-book-private-note"><LockKeyhole size={13} /> This supplier has not shared a price list with your account.</p>}
          </div>}
          <div className="supplier-book-edit">
            <label>Notes<textarea rows="2" maxLength="500" value={draft.notes} onChange={event => setBookDrafts(current => ({ ...current, [entry.id]: { ...draft, notes: event.target.value } }))} placeholder="Add private notes for your team" /></label>
            <div className="supplier-book-edit-actions">
              <label>Priority<input type="number" min="1" max="100" value={draft.priority} onChange={event => setBookDrafts(current => ({ ...current, [entry.id]: { ...draft, priority: event.target.value } }))} aria-label={`Priority order for ${entry.name}`} /></label>
              <label className="supplier-book-preferred"><input type="checkbox" checked={draft.preferred} onChange={event => setBookDrafts(current => ({ ...current, [entry.id]: { ...draft, preferred: event.target.checked } }))} /> Preferred</label>
              <button type="button" className="button button-secondary" disabled={saving} onClick={() => saveSupplierBookEntry(entry)}><Check size={13} /> Save</button>
            </div>
          </div>
        </article>
      })}</div> : <div className="supplier-book-empty"><span><Phone size={20} /></span><b>Your supplier book is ready to build</b><p>Add a wholesaler you already work with, or invite them to explore the supplier demo.</p><button className="button button-secondary" type="button" onClick={() => setShowBookForm(true)}><UserPlus size={14} /> Add your first supplier</button></div>}
      <p className="supplier-disclaimer">Scorecards use recorded demo quotes and fulfilment only; unavailable metrics stay blank. A verification badge appears only when a supplier has verified status. WhatsApp opens a message for you to review and send.</p>
    </section> : tab === 'onboarding' ? <SupplierOnboarding
      supplier={selectedSupplier}
      catalogueCount={catalogue.length}
      hasQuote={selectedSupplierHasQuote}
      onSupplierUpdated={updated => setSuppliers(current => current.map(supplier => supplier.slug === updated.slug ? updated : supplier))}
      onNavigate={setTab}
      onNotice={setNotice}
      onError={setError}
    /> : tab === 'inbox' ? canViewOrder ? <div className="supplier-inbox-layout">
      <section className="panel rfq-inbox">
        <div className="panel-heading"><div><h2>Incoming requests</h2><p>Quote requests from retailers you work with.</p></div><span className="inbox-count">{supplierInboxTotal} open</span></div>
        <div className="supplier-alert-status"><Bell size={13} /><span><b>Demo inbox alerts active</b><small>WhatsApp, app push, and SMS delivery need provider setup; no external messages are sent in this prototype.</small></span></div>
        {canViewOrder ? <button className={`rfq-inbox-item ${selected ? 'selected' : ''}`} onClick={() => setSelected(true)}>
          <div className="inbox-item-top"><div className="avatar avatar-saffron">RK</div><span className="time-pill"><Clock3 size={12} /> Live demo</span></div>
          <b>{order.retailerName || 'Retailer'}</b><small>{[order.deliveryAddress?.address, order.deliveryAddress?.pincode].filter(Boolean).join(' · ') || 'Delivery details not provided'} · {itemCount} line items</small>
          <div className="inbox-item-bottom"><StatusBadge status={supplierOrderStatus} /><ArrowRight size={15} /></div>
        </button> : <div className="empty-state">No request for this supplier. The retailer sends RFQs only to selected wholesalers.</div>}
        {canViewOrder && <div className="demo-inbox-note">This request is shared with the retailer demo in the other tab.</div>}
        {canViewOrder && <div className="supplier-inbox-guide"><span className="supplier-guide-icon"><Sparkles size={15} /></span><div><b>How it works</b><p>Set your prices and terms, then send a quote. The retailer reviews it before approving anything.</p></div></div>}
      </section>

      <section className="panel rfq-detail">
        <div className="panel-heading"><div><span className="step-overline">RFQ · {order?.reference}</span><h2>Quote request</h2><p>From {order?.retailerName || 'Retailer'}</p></div><StatusBadge status={supplierOrderStatus} /></div>
        {autoQuoteDraft && <div className="supplier-stock-warning" role="status"><Sparkles size={16} /><span><b>Auto-quote draft ready · approval required</b><small>Prefilled from your price list for a trusted retailer. Review stock, delivery, and prices, then approve by sending.</small></span></div>}
        {supplierResponse.status === 'rejected' && <div className="supplier-stock-warning" role="status"><XCircle size={16} /><span><b>You declined this request</b><small>The retailer has been notified. You can revise your response below if you are still able to quote.</small></span></div>}
        {pendingCounterOffer && <div className="supplier-stock-warning supplier-counter-alert" role="status"><BadgeCheck size={16} /><span><b>Retailer counter-offer received</b><small>Compare their proposed prices with your pre-set floor. You can accept, revise, send your floor prices, or decline.</small></span></div>}
        <div className="supplier-expiry-strip"><Timer size={15} /><span>{activeQuote ? 'Quote expiry' : 'Request deadline'} · {expiryLabel}</span><button className="button button-secondary" disabled={saving} onClick={extendExpiry}>Extend 24 hours</button></div>
        <div className="rfq-product-editor">{(order?.items || []).map((product, index) => {
          const listedProduct = catalogue.find(item => `${item.brand}|${item.product}|${item.pack}`.trim().toLowerCase() === `${product.brand}|${product.product}|${product.pack}`.trim().toLowerCase())
          return <div className="rfq-edit-row" key={product.id || index}>
            <div><b>{product.brand} {product.product}</b><small>{product.pack} · Qty {product.quantity} {product.unit}</small></div>
            <label>Unit price<input required type="number" min="0" step="0.01" value={prices[index] ?? ''} onChange={event => setPrices(current => current.map((price, i) => i === index ? event.target.value : price))} placeholder="Enter price" /></label>
            <label>MOQ<input required type="text" value={moq[index] || ''} onChange={event => setMoq(current => current.map((value, i) => i === index ? event.target.value : value))} placeholder="Minimum quantity" /></label>
            <label>Stock status<select required aria-label={`Stock status for ${product.brand} ${product.product}`} value={lineDetails[index]?.stockStatus ?? defaultLineStatus(product, listedProduct).stockStatus} onChange={event => updateLineDetail(index, 'stockStatus', event.target.value)}><option value="">Select status</option><option value="available">Available</option><option value="partial">Partial</option><option value="unavailable">Unavailable</option></select></label>
            <label>Available quantity<input required aria-label={`Available quantity for ${product.brand} ${product.product}`} type="number" min="0" max="1000000" step="1" value={lineDetails[index]?.availableQuantity ?? listedProduct?.stock ?? ''} onChange={event => updateLineDetail(index, 'availableQuantity', event.target.value)} /></label>
            <label>Delivery date<input aria-label={`Delivery date for ${product.brand} ${product.product}`} type="date" value={lineDetails[index]?.deliveryDate || deliveryDate} onChange={event => updateLineDetail(index, 'deliveryDate', event.target.value)} /></label>
          </div>
        })}</div>
        <div className="supplier-quote-fields">
          <label>Estimated delivery<input required value={deliveryLabel} onChange={event => setDeliveryLabel(event.target.value)} placeholder="Enter delivery estimate" /></label>
          <label>Delivery date<input required type="date" value={deliveryDate} onChange={event => setDeliveryDate(event.target.value)} /></label>
          <label>Freight charge<input required type="number" min="0" value={freight} onChange={event => setFreight(event.target.value)} placeholder="Enter charge" /></label>
          <label>GST<input required type="number" min="0" value={gst} onChange={event => setGst(event.target.value)} placeholder="Enter amount or 0" /></label>
          <label>Discount<input required type="number" min="0" value={discount} onChange={event => setDiscount(event.target.value)} placeholder="Enter amount or 0" /></label>
          <label>Payment terms<select required value={paymentTerms} onChange={event => setPaymentTerms(event.target.value)}><option value="">Select terms</option><option>7 days credit</option><option>Payment on delivery</option><option>Advance payment</option></select></label>
          <label>Quote valid until<input required type="date" value={validUntil} onChange={event => setValidUntil(event.target.value)} /></label>
        </div>
        <div className="supplier-quote-total"><div><small>ESTIMATED ITEMS TOTAL</small><b>{formatINR(retailerTotal)}</b></div><button className="button button-primary" disabled={saving || !order || quoteEditingClosed || lineDetails.length !== order.items.length} onClick={sendQuote}>{saving ? 'Saving…' : quoteEditingClosed ? 'Order approved' : <><Send size={15} /> {sent ? 'Revise and resend quote' : 'Accept request & send quote'} <ArrowRight size={15} /></>}</button></div>
        {!supplierOrderClosed && <div className="supplier-rfq-actions">
          {!sent && <label>Optional decline reason<input maxLength={240} value={counterReason} onChange={event => setCounterReason(event.target.value)} placeholder="e.g. Out of stock this week" /></label>}
          {!sent && <button className="button button-secondary supplier-reject-button" disabled={saving} onClick={rejectRequest}><XCircle size={14} /> Reject request</button>}
        </div>}
        {pendingCounterOffer && <div className="supplier-counter-actions"><div><b>Retailer proposed prices</b><small>{pendingCounterOffer.prices.map((price, index) => `${order.items[index].brand} ${order.items[index].product}: ${formatINR(price)}`).join(' · ')}</small></div><button className="button button-secondary" disabled={saving} onClick={() => respondToCounter('accept')}>Accept counter</button><button className="button button-secondary" disabled={saving} onClick={() => respondToCounter('floor')}>Send floor prices</button><button className="button button-secondary" disabled={saving} onClick={() => respondToCounter('revise')}>Counter with edited prices</button><button className="button button-quiet" disabled={saving} onClick={() => respondToCounter('reject')}>Decline counter</button></div>}
        <p className="supplier-disclaimer">Your quote is shared only with the retailer who sent this request. No order is placed until they approve.</p>
        {order?.chosenSupplier?.slug === selectedSupplierSlug && <OrderProgress order={order} onOpen={() => setTab('fulfillment')} />}
      </section></div> : <section className="supplier-no-request">
        <div className="supplier-empty-illustration"><PackageOpen size={29} /><span><Check size={12} /></span></div>
        <div className="supplier-empty-copy"><span className="eyebrow">{supplierOrderClosed ? 'REQUEST COMPLETE' : 'INBOX STATUS'}</span><h2>{emptyRequestTitle}</h2><p>{emptyRequestMessage}</p></div>
        <div className="supplier-empty-aside"><b>Make the most of the wait</b><span>Keep product names, pack sizes, and prices current so your next quote is quicker to prepare.</span><button className="button button-secondary" onClick={() => setTab('catalogue')}>Open my catalogue <ArrowRight size={14} /></button></div>
      </section> : tab === 'fulfillment' ? <SupplierFulfillment order={order} orders={state?.orders} supplierSlug={selectedSupplierSlug} refresh={refresh} onError={setError} onNotice={setNotice} /> : tab === 'catalogue' || tab === 'pricebook' ? <SupplierCatalogue catalogue={catalogue} setCatalogue={setCatalogue} schemes={schemes} setSchemes={setSchemes} refresh={refresh} setError={setError} setNotice={setNotice} /> : tab === 'pricing' ? selectedSupplier ? <SupplierPricingControls key={selectedSupplierSlug} supplier={selectedSupplier} catalogue={catalogue} schemes={schemes} onSupplierUpdated={pricingControl => setSuppliers(current => current.map(supplier => supplier.slug === selectedSupplierSlug ? { ...supplier, pricingControl } : supplier))} onError={setError} onNotice={setNotice} onOpenOnboarding={() => setTab('onboarding')} /> : <section className="panel"><div className="empty-state" role={stateLoadError ? 'alert' : 'status'}>{stateLoadError || (state ? 'The selected supplier account is unavailable.' : 'Loading supplier pricing settings…')}</div></section> : tab === 'analytics' ? <SupplierAnalytics catalogue={catalogue} supplier={selectedSupplier} order={order} /> : tab === 'trust' ? <SupplierTrust supplier={selectedSupplier} order={order} products={catalogue} retailerReviews={state?.retailerReviews} orderDisputes={state?.orderDisputes} refresh={refresh} /> : tab === 'market' ? <SupplierMarket catalogue={catalogue} supplier={selectedSupplier} order={order} refresh={refresh} onError={setError} onNotice={setNotice} onOpenCatalogue={() => setTab('catalogue')} /> : tab === 'platform' ? <Platform /> : <section className="panel catalogue-panel supplier-catalogue-panel">
      <div className="panel-heading supplier-catalogue-heading"><div><h2>Products &amp; stock</h2><p>Keep available quantities, pack sizes, and wholesale prices accurate for every quote.</p></div><div className="supplier-catalogue-actions"><a className="button button-secondary supplier-template-link" href={`data:text/csv;charset=utf-8,${encodeURIComponent('brand,product,pack,unit,stock,price\n')}`} download="orderbridge-catalogue-template.csv"><FileSpreadsheet size={15} /> CSV template</a><button className="button button-primary" onClick={() => catalogueFileRef.current?.click()}><Upload size={15} /> Upload stock CSV</button><input ref={catalogueFileRef} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Upload product stock CSV" onChange={readCatalogueFile} /></div></div>
      <div className="catalogue-health-strip"><span><Boxes size={16} /><b>{catalogue.length}</b> products</span><span className="catalogue-health-good"><Check size={15} /><b>{catalogue.filter(product => product.inStock && product.stock >= 35).length}</b> in stock</span><span className={lowStockProducts.length ? 'catalogue-health-low' : 'catalogue-health-good'}>{lowStockProducts.length ? <PackageOpen size={15} /> : <BadgeCheck size={15} />}<b>{lowStockProducts.length}</b> need attention</span></div>
      {catalogueImport.products.length > 0 && <div className="catalogue-import-preview"><div className="catalogue-import-copy"><span><FileSpreadsheet size={18} /></span><div><b>{catalogueImport.fileName}</b><small>{catalogueImport.products.length} valid product {catalogueImport.products.length === 1 ? 'row' : 'rows'} · matched products update, new products are added</small></div></div><div className="catalogue-import-actions"><button className="button button-secondary" disabled={saving} onClick={() => setCatalogueImport({ fileName: '', products: [] })}>Cancel</button><button className="button button-primary" disabled={saving} onClick={importCatalogue}>{saving ? 'Importing…' : `Import ${catalogueImport.products.length} products`}</button></div><div className="catalogue-preview-list">{catalogueImport.products.slice(0, 3).map((product, index) => <span key={`${product.brand}-${product.product}-${index}`}>{product.brand} {product.product}<small>{product.stock} units · {formatINR(product.price)}</small></span>)}</div></div>}
      <form className="catalogue-add-product" onSubmit={addCatalogueProduct}>
        <div><b>Add a product</b><small>Add or update one catalogue item.</small></div>
        <label>Brand<input required maxLength={100} value={manualProduct.brand} onChange={event => setManualProduct(current => ({ ...current, brand: event.target.value }))} placeholder="e.g. Parle" /></label>
        <label>Product<input required maxLength={160} value={manualProduct.product} onChange={event => setManualProduct(current => ({ ...current, product: event.target.value }))} placeholder="e.g. Parle-G Gold" /></label>
        <label>Pack size<input required maxLength={120} value={manualProduct.pack} onChange={event => setManualProduct(current => ({ ...current, pack: event.target.value }))} placeholder="e.g. 1 kg · 10 packets" /></label>
        <label>Unit<input required maxLength={32} value={manualProduct.unit} onChange={event => setManualProduct(current => ({ ...current, unit: event.target.value }))} /></label>
        <label>Stock<input required type="number" min="0" max="1000000" step="1" value={manualProduct.stock} onChange={event => setManualProduct(current => ({ ...current, stock: event.target.value }))} placeholder="0" /></label>
        <label>Price (Rs)<input required type="number" min="0" max="10000000" step="0.01" value={manualProduct.price} onChange={event => setManualProduct(current => ({ ...current, price: event.target.value }))} placeholder="0.00" /></label>
        <button className="button button-secondary" disabled={saving}><Check size={14} /> Add product</button>
      </form>
      <label className="catalogue-search"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products or pack size" /></label>
      <div className="catalogue-table catalogue-editable">
        <div className="catalogue-head"><span>PRODUCT</span><span>PACK SIZE</span><span>AVAILABLE STOCK</span><span>WHOLESALE PRICE</span><span /></div>
        {visibleCatalogue.map(product => <div className="catalogue-row" key={product.id}>
          <div className="catalogue-product-cell"><b>{product.brand} {product.product}</b><small><i className={`catalogue-stock-dot ${product.stock === 0 ? 'out' : product.stock < 35 ? 'low' : ''}`} />{product.stock === 0 ? 'Out of stock' : product.stock < 35 ? 'Low stock · confirm before quoting' : 'Available'}</small></div>
          <label className="sr-only" htmlFor={`catalogue-pack-${product.id}`}>Pack size</label><input id={`catalogue-pack-${product.id}`} value={catalogueDrafts[product.id]?.pack ?? product.pack} onChange={event => updateCatalogueDraft(product.id, 'pack', event.target.value)} />
          <label className="sr-only" htmlFor={`catalogue-stock-${product.id}`}>Available stock units</label><input id={`catalogue-stock-${product.id}`} type="number" min="0" step="1" value={catalogueDrafts[product.id]?.stock ?? product.stock} onChange={event => updateCatalogueDraft(product.id, 'stock', event.target.value)} />
          <label className="sr-only" htmlFor={`catalogue-price-${product.id}`}>Wholesale price in rupees</label><input id={`catalogue-price-${product.id}`} type="number" min="0" step="0.01" value={catalogueDrafts[product.id]?.price ?? product.price} onChange={event => updateCatalogueDraft(product.id, 'price', event.target.value)} />
          <button className="button button-secondary catalogue-save-button" onClick={() => saveCatalogueProduct(product)}><Check size={13} /> Save</button>
        </div>)}
      </div>
      {!visibleCatalogue.length && <div className="empty-state">No catalogue products match that search.</div>}
      <p className="supplier-disclaimer">Only the products and prices you enter are stored in this in-memory prototype. They reset when the backend restarts. Uploading or editing stock does not connect to a warehouse or place an order.</p>
    </section>}

    {!retailer && <footer className="supplier-footer">OrderBridge does not collect payments, arrange delivery, or contact buyers in this prototype.</footer>}
  </div>
}

function OrderProgress({ order, onOpen }) {
  return <section className="supplier-order-progress">
    <div><h3>Order progress · {order.reference}</h3><p>Supplier-reported status; manage packing, dispatch, and proof in fulfilment.</p></div>
    <div className="timeline-steps">{order.timeline.map((event, index) => <div className="timeline-step" key={`${event.status}-${index}`}><span className="timeline-step-mark"><Check size={11} /></span><div><b>{event.label}</b><small>{event.detail} · {new Date(event.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small></div></div>)}</div>
    {!['delivered', 'received'].includes(order.status) && <button className="button button-secondary" onClick={onOpen}>Open orders &amp; fulfilment <ArrowRight size={14} /></button>}
    {['delivered', 'received'].includes(order.status) && <span className="status-badge badge-green"><i /> Delivery confirmed</span>}
  </section>
}
