import { AsyncLocalStorage } from 'node:async_hooks'

const suppliers = [
  { slug: 'sharma', name: 'Sharma Traders', location: 'Masjid Bunder', initials: 'ST', color: 'blue', phone: '', whatsappPhone: '' },
  { slug: 'kalbadevi', name: 'Kalbadevi Wholesale Mart', location: 'Kalbadevi', initials: 'KW', color: 'purple', phone: '', whatsappPhone: '' },
  { slug: 'bhandup', name: 'Bhandup Distributors', location: 'Bhandup', initials: 'BD', color: 'green', phone: '', whatsappPhone: '' },
]
for (const supplier of suppliers) {
  supplier.profile = {
    shopName: '',
    gstin: '',
    address: '',
    photos: [],
    categories: [],
    brands: [],
    pincodes: [],
    deliveryDays: [],
    cutoffTime: '14:00',
  }
  supplier.staff = []
  supplier.retailers = []
  supplier.creditLimits = {}
  supplier.upiId = ''
}
const isValidCalendarDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const catalogue = []
for (const product of catalogue) {
  product.category = product.category || (
    /clean|wash|dish/i.test(`${product.brand} ${product.product}`) ? 'Cleaning' : 'Packaged foods'
  )
  product.unitsPerCase = Number(product.unitsPerCase) || Number(product.pack.match(/(\d+)\s+(?:packets|packs|bottles|bars)/i)?.[1]) || 1
  product.barcode = product.barcode || ''
  product.hsn = product.hsn || ''
  product.stockStatus = product.stock === 0 ? 'out_of_stock' : product.stock < 35 ? 'low_stock' : 'in_stock'
  product.priceHistory = [{ price: product.price, effectiveAt: new Date().toISOString(), source: 'seed' }]
  product.pendingPriceChanges = []
  product.schemes = []
}
function defaultPricingControl() {
  const visibleProductIds = catalogue.map(product => product.id)
  const tier = () => ({
    priceAdjustmentPercent: 0,
    schemeIds: [],
    paymentTerms: '',
    visibleProductIds: [...visibleProductIds],
  })
  return {
    tiers: { A: tier(), B: tier(), C: tier() },
    retailerRules: {},
    productMinimums: {},
    freight: { type: '', freeAbove: 0, flatFee: 0, pincodeCharges: {} },
    quoteControls: {
      trustedRetailerIds: [],
      standardProductIds: [],
      autoQuoteEnabled: false,
      requireApproval: true,
      floorPrices: {},
    },
  }
}
for (const supplier of suppliers) supplier.pricingControl = defaultPricingControl()
const initialSuppliers = structuredClone(suppliers)
const initialCatalogue = structuredClone(catalogue)
const schemes = []
const initialSchemes = structuredClone(schemes)

const orderTemplate = {
  id: 'demo-001',
  reference: '',
  retailerName: '',
  message: '',
  branchId: '',
  branchName: '',
  warehouseId: '',
  warehouseName: '',
  items: [],
  supplierSlugs: [],
  status: 'draft',
  deliveryAddress: { address: '', pincode: '', deliveryDate: '' },
  invoice: null,
  payment: { paidAmount: null, creditLimit: null, dueDate: '', upiId: '', lastReminderAt: null },
  deliveryProof: null,
  fulfilledQuantities: null,
  shortages: [],
  expiresAt: null,
  retailerIds: {},
  supplierResponses: {},
  counterOffers: [],
  chosenSupplierSlug: null,
  createdAt: null,
  timeline: [],
}

const quotesTemplate = []
const retailerReviewsTemplate = []
const orderDisputesTemplate = []
const branches = []
const auditTrail = []
let retailerProfile = null
const retailerSupplierBook = []
const supplierQuoteHistory = []
const supplierDeliveryHistory = []
const initialOrder = structuredClone(orderTemplate)
const initialQuotes = structuredClone(quotesTemplate)
let nextOrderNumber = 1

const orderDrafts = []
const initialOrderDrafts = structuredClone(orderDrafts)
const orderTemplates = []
const initialOrderTemplates = structuredClone(orderTemplates)
const recurringOrders = []
const initialRecurringOrders = structuredClone(recurringOrders)
const orderHistory = []
const initialOrderHistory = structuredClone(orderHistory)

const notificationsTemplate = []
const autoQuoteDraftsTemplate = new Map()
const followupSettings = {
  enabled: {
    quoteDeadline: true,
    stockConfirmation: true,
    overdueDispatch: true,
    reorderDue: false,
  },
  quietHours: { start: '21:00', end: '08:00' },
  dailyMessageCap: 3,
  reorderIntervalDays: '',
}
const initialFollowupSettings = structuredClone(followupSettings)
const followupDraftsTemplate = []
const followupEventKeysTemplate = new Set()

const orderContexts = new Map()
const orderContextStorage = new AsyncLocalStorage()
let activeOrderId = 'demo-001'

function createOrderContext(orderId) {
  const contextOrder = structuredClone(initialOrder)
  contextOrder.id = orderId
  return {
    order: contextOrder,
    quotes: structuredClone(initialQuotes),
    retailerReviews: structuredClone(retailerReviewsTemplate),
    orderDisputes: structuredClone(orderDisputesTemplate),
    notifications: structuredClone(notificationsTemplate),
    autoQuoteDrafts: structuredClone(autoQuoteDraftsTemplate),
    followupDrafts: structuredClone(followupDraftsTemplate),
    followupEventKeys: structuredClone(followupEventKeysTemplate),
  }
}

orderContexts.set(activeOrderId, createOrderContext(activeOrderId))

function currentOrderContextId() {
  return orderContextStorage.getStore()?.id || activeOrderId
}

function currentOrderContext() {
  const context = orderContexts.get(currentOrderContextId())
  if (!context) throw new Error(`Demo order context "${currentOrderContextId()}" was not found.`)
  return context
}

function scopedValue(key, target) {
  return new Proxy(target, {
    get(_target, property) {
      const value = currentOrderContext()[key][property]
      return typeof value === 'function' ? value.bind(currentOrderContext()[key]) : value
    },
    set(_target, property, value) {
      currentOrderContext()[key][property] = value
      return true
    },
    deleteProperty(_target, property) {
      return delete currentOrderContext()[key][property]
    },
    has(_target, property) {
      return property in currentOrderContext()[key]
    },
    ownKeys() {
      return Reflect.ownKeys(currentOrderContext()[key])
    },
    getOwnPropertyDescriptor(_target, property) {
      const descriptor = Object.getOwnPropertyDescriptor(currentOrderContext()[key], property)
      return descriptor ? { ...descriptor, configurable: true } : undefined
    },
  })
}

const order = scopedValue('order', {})
const quotes = scopedValue('quotes', [])
const retailerReviews = scopedValue('retailerReviews', [])
const orderDisputes = scopedValue('orderDisputes', [])
const notifications = scopedValue('notifications', [])
const autoQuoteDrafts = scopedValue('autoQuoteDrafts', new Map())
const followupDrafts = scopedValue('followupDrafts', [])
const followupEventKeys = scopedValue('followupEventKeys', new Set())

export function hasDemoOrder(orderId) {
  return orderContexts.has(orderId)
}

export function withDemoOrderContext(orderId, callback) {
  if (!hasDemoOrder(orderId)) return false
  return orderContextStorage.run({ id: orderId }, callback)
}

export function withNewDemoOrderContext(callback) {
  const previousActiveOrderId = activeOrderId
  const orderId = `demo-${String(nextOrderNumber++).padStart(3, '0')}`
  if (orderContexts.has(orderId) && orderContexts.get(orderId).order.items.length) {
    throw new Error('Could not allocate a unique demo order ID.')
  }
  orderContexts.set(orderId, createOrderContext(orderId))
  activeOrderId = orderId
  let result
  try {
    result = orderContextStorage.run({ id: orderId }, () => callback(orderId))
  } catch (error) {
    orderContexts.delete(orderId)
    activeOrderId = previousActiveOrderId
    nextOrderNumber = Number(orderId.slice(5))
    throw error
  }
  if (result?.error) {
    orderContexts.delete(orderId)
    activeOrderId = previousActiveOrderId
    nextOrderNumber = Number(orderId.slice(5))
  }
  return result
}

export function listDemoOrders() {
  return [...orderContexts.keys()]
    .map(orderId => withDemoOrderContext(orderId, () => publicOrder()))
    .filter(item => item.items.length)
    .sort((left, right) => (right.createdAt || '').localeCompare(left.createdAt || ''))
}

function applyDuePriceChanges() {
  const today = new Date().toISOString().slice(0, 10)
  for (const product of catalogue) {
    const pending = product.pendingPriceChanges || []
    const due = pending.filter(change => change.effectiveDate <= today)
    if (!due.length) continue
    for (const change of due.sort((left, right) => left.effectiveDate.localeCompare(right.effectiveDate))) {
      const oldPrice = product.price
      product.price = change.price
      product.priceHistory.push({ price: change.price, effectiveAt: new Date(`${change.effectiveDate}T00:00:00.000Z`).toISOString(), source: 'scheduled' })
      if (oldPrice !== change.price) {
        addAuditEvent('catalogue_price_changed', 'product', product.id, {
          product: `${product.brand} ${product.product}`,
          oldPrice,
          newPrice: change.price,
          source: 'scheduled',
        })
      }
    }
    product.pendingPriceChanges = pending.filter(change => change.effectiveDate > today)
  }
}

export function getOfflineDemoCatalogue() {
  applyDuePriceChanges()
  return {
    data: { products: catalogue.map(({ id, brand, product, pack, unit, category, stock, price, stockStatus, updatedAt }) => ({
      id, brand, product, pack, unit, category, stock, price, stockStatus, updatedAt,
    })) },
  }
}

const catalogueCopy = () => {
  applyDuePriceChanges()
  return structuredClone(catalogue)
}
const publicSupplier = supplier => supplier
  ? structuredClone(Object.fromEntries(Object.entries(supplier).filter(([key]) => !['pricingControl', 'creditLimits', 'upiId'].includes(key))))
  : null
const supplierCopy = () => suppliers.map(publicSupplier)
const orderCopy = () => structuredClone(currentOrderContext().order)
const disputeCopies = () => orderDisputes.map(dispute => ({
  ...structuredClone(dispute),
  photoProof: dispute.photoProof ? { fileName: dispute.photoProof.fileName } : null,
}))

function addNotification(recipient, type, title, detail) {
  const notification = { id: `notice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, recipient, type, title, detail, read: false, createdAt: new Date().toISOString(), orderId: order.id }
  notifications.unshift(notification)
  return notification
}

function addAuditEvent(action, entity, entityId, details = {}) {
  auditTrail.unshift({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    action,
    entity,
    entityId,
    details: structuredClone(details),
    actor: 'workspace user',
    at: new Date().toISOString(),
  })
  if (auditTrail.length > 500) auditTrail.length = 500
}

function supplierBySlug(slug) {
  return suppliers.find(supplier => supplier.slug === slug)
}

function currentRetailerCreditKey(slug) {
  return order.retailerIds[slug] || `name:${order.retailerName.trim().toLowerCase()}`
}

function quoteFor(slug) {
  const quote = quotes.find(item => item.supplierSlug === slug)
  if (!quote) return null
  const supplier = supplierBySlug(slug)
  const itemTotal = quote.prices.reduce((total, price, index) => total + price * order.items[index].quantity, 0)
  return {
    ...structuredClone(quote),
    id: quote.supplierSlug,
    supplier: publicSupplier(supplier),
    itemTotal,
    total: itemTotal + quote.freight + quote.gst - quote.discount,
    days: quote.deliveryLabel?.includes('Tomorrow') ? 1 : quote.deliveryLabel?.includes('Mon') ? 3 : 4,
    delivery: quote.deliveryLabel || 'Awaiting supplier quote',
    valid: quote.validUntil ? new Date(quote.validUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Awaiting quote',
    prices: [...quote.prices],
    moq: [...quote.moq],
    terms: quote.paymentTerms,
    lineDetails: structuredClone(quote.lineDetails || []),
    expiresAt: quote.validUntil,
    quoteTime: `Today, ${new Date(quote.quotedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`,
    counterOffer: structuredClone(order.counterOffers.find(offer => offer.supplierSlug === slug && offer.status === 'pending') || null),
  }
}

function matchInvoiceLines(invoiceLines) {
  const quote = quoteFor(order.chosenSupplierSlug)
  return invoiceLines.map((line, index) => {
    const item = order.items[index]
    const expectedQuantity = order.fulfilledQuantities?.[index] ?? item.quantity
    const expectedPrice = Number(quote?.prices[index])
    const expectedDescription = `${item.brand} ${item.product}`.trim().toLowerCase()
    const invoiceDescription = line.description.trim().toLowerCase()
    const mismatches = []
    if (line.quantity !== expectedQuantity) mismatches.push('quantity')
    if (!Number.isFinite(expectedPrice) || Math.abs(line.unitPrice - expectedPrice) > 0.01) mismatches.push('unit_price')
    if (invoiceDescription !== expectedDescription) mismatches.push('product')
    return {
      itemIndex: index,
      expected: { description: `${item.brand} ${item.product}`, quantity: expectedQuantity, unitPrice: expectedPrice },
      invoiced: { description: line.description.trim(), quantity: line.quantity, unitPrice: line.unitPrice },
      mismatches,
      matches: mismatches.length === 0,
    }
  })
}

function refreshInvoiceMatching() {
  if (!order.invoice?.lines) return
  order.invoice.matching = matchInvoiceLines(order.invoice.lines)
  order.invoice.matchingStatus = order.invoice.matching.every(line => line.matches) ? 'matched' : 'mismatch'
}

function publicOrder() {
  const sharedOrder = orderCopy()
  delete sharedOrder.retailerIds
  return {
    ...sharedOrder,
    suppliers: order.supplierSlugs.map(slug => publicSupplier(supplierBySlug(slug))),
    chosenSupplier: order.chosenSupplierSlug ? publicSupplier(supplierBySlug(order.chosenSupplierSlug)) : null,
    quotes: order.supplierSlugs.map(quoteFor).filter(Boolean),
  }
}

export function getDemoBootstrap() {
  evaluateAutomatedFollowups()
  const allRetailerReviews = [...orderContexts.keys()]
    .flatMap(orderId => withDemoOrderContext(orderId, () => structuredClone(currentOrderContext().retailerReviews)))
  const allOrderDisputes = [...orderContexts.keys()]
    .flatMap(orderId => withDemoOrderContext(orderId, () => disputeCopies()))
  return {
    order: publicOrder(),
    orders: listDemoOrders(),
    suppliers: supplierCopy(),
    products: catalogueCopy(),
    schemes: structuredClone(schemes),
    notifications: listDemoNotifications('retailer').concat(listDemoNotifications('supplier')),
    retailerReviews: allRetailerReviews,
    orderDisputes: allOrderDisputes,
    branches: structuredClone(branches),
    auditTrail: structuredClone(auditTrail),
    retailerProfile: retailerProfile ? {
      shopName: retailerProfile.shopName,
      address: retailerProfile.address,
      pincode: retailerProfile.pincode,
      gstin: retailerProfile.gstin,
      categories: [...retailerProfile.categories],
      supplierSlugs: [...retailerProfile.supplierSlugs],
      updatedAt: retailerProfile.updatedAt,
    } : null,
    retailerSuppliers: retailerSupplierBook
      .map(retailerSupplierDetails)
      .sort((left, right) => left.priority - right.priority || left.name.localeCompare(right.name)),
    orderDrafts: structuredClone(orderDrafts),
    orderTemplates: structuredClone(orderTemplates),
    recurringOrders: structuredClone(recurringOrders),
    orderHistory: structuredClone(orderHistory),
  }
}

function normalizeIndianPhone(phone) {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits
  return /^[6-9]\d{9}$/.test(normalized) ? `+91${normalized}` : ''
}

function retailerSupplierDetails(entry) {
  const supplier = entry.supplierSlug ? supplierBySlug(entry.supplierSlug) : null
  if (!supplier) return { ...structuredClone(entry), supplier: null, scorecard: null, terms: null, sharedPriceList: null }

  const retailerContact = retailerProfile?.phone
    ? supplier.retailers.find(retailer => normalizeIndianPhone(retailer.phone) === retailerProfile.phone)
    : null
  const retailerRule = retailerContact ? supplier.pricingControl.retailerRules[retailerContact.id] : null
  const tierKey = retailerRule?.tier || 'B'
  const tier = supplier.pricingControl.tiers[tierKey]
  const visibleIds = new Set(tier?.visibleProductIds || [])
  const sharedProducts = visibleIds.size
    ? catalogue.filter(product => visibleIds.has(product.id)).map(product => ({
      id: product.id,
      brand: product.brand,
      product: product.product,
      pack: product.pack,
      unit: product.unit,
      price: Math.round(product.price * (1 + (tier.priceAdjustmentPercent || 0) / 100) * 100) / 100,
      moq: supplier.pricingControl.productMinimums[product.id] || 0,
      stockStatus: product.stockStatus,
      updatedAt: product.updatedAt || null,
    }))
    : []
  const quotesSeen = supplierQuoteHistory.filter(item => item.supplierSlug === supplier.slug)
  const deliveriesSeen = supplierDeliveryHistory.filter(item => item.supplierSlug === supplier.slug)
  const responseMinutes = quotesSeen.length
    ? Math.round(quotesSeen.reduce((sum, item) => sum + item.responseMinutes, 0) / quotesSeen.length)
    : null
  const onTimeSamples = deliveriesSeen.filter(item => item.onTime !== null)
  const onTimePercent = onTimeSamples.length
    ? Math.round(onTimeSamples.filter(item => item.onTime).length / onTimeSamples.length * 100)
    : null
  const fillSamples = deliveriesSeen.filter(item => item.fillRate !== null)
  const fillRate = fillSamples.length
    ? Math.round(fillSamples.reduce((sum, item) => sum + item.fillRate, 0) / fillSamples.length)
    : null
  const productObservations = new Map()
  for (const quoteRecord of quotesSeen) {
    for (const item of quoteRecord.items) {
      const values = productObservations.get(item.key) || []
      values.push(item.price)
      productObservations.set(item.key, values)
    }
  }
  const stableProducts = [...productObservations.values()].filter(values => values.length > 1)
  const priceStability = stableProducts.length
    ? Math.round(stableProducts.filter(values => {
      const mean = values.reduce((sum, price) => sum + price, 0) / values.length
      return mean > 0 && (Math.max(...values) - Math.min(...values)) / mean <= 0.05
    }).length / stableProducts.length * 100)
    : null
  const ruleTerms = retailerRule?.paymentTerms && retailerRule.paymentTerms !== 'inherit'
    ? retailerRule.paymentTerms
    : tier?.paymentTerms || ''
  const freight = supplier.pricingControl.freight
  const terms = {
    deliveryDays: supplier.profile.deliveryDays || [],
    cutoffTime: supplier.profile.cutoffTime || '',
    minimumOrderValue: retailerRule?.minimumOrderValue || 0,
    paymentTerms: ruleTerms,
    freightType: freight.type || '',
    freightFee: freight.flatFee || 0,
    freeFreightAbove: freight.freeAbove || 0,
    pincodeCharge: retailerProfile?.pincode
      ? freight.pincodeCharges[retailerProfile.pincode] ?? null
      : null,
  }
  const responseLabel = responseMinutes == null ? null
    : responseMinutes < 60 ? `${responseMinutes} min`
      : `${Math.floor(responseMinutes / 60)}h ${responseMinutes % 60}m`
  return {
    ...structuredClone(entry),
    supplier: {
      slug: supplier.slug,
      name: supplier.profile.shopName || supplier.name,
      location: supplier.location,
      initials: supplier.initials,
      color: supplier.color,
      phone: supplier.phone,
      whatsappPhone: supplier.whatsappPhone,
      profile: {
        address: supplier.profile.address,
        gstin: supplier.profile.gstin,
        categories: [...supplier.profile.categories],
        brands: [...supplier.profile.brands],
        pincodes: [...supplier.profile.pincodes],
      },
    },
    scorecard: {
      onTimePercent,
      responseMinutes,
      responseLabel,
      fillRate,
      priceStability: null,
      completedOrders: deliveriesSeen.length,
      quotesObserved: quotesSeen.length,
      verified: supplier.verified === true,
      fastResponder: quotesSeen.length >= 3 && responseMinutes <= 60,
    },
    terms,
    sharedPriceList: sharedProducts.length ? sharedProducts : null,
  }
}

function ensureRetailerBookEntry(supplierSlug) {
  let entry = retailerSupplierBook.find(item => item.supplierSlug === supplierSlug)
  if (!entry) {
    const supplier = supplierBySlug(supplierSlug)
    if (!supplier) return null
    entry = {
      id: `retailer-supplier-${supplierSlug}`,
      supplierSlug,
      name: supplier.profile.shopName || supplier.name,
      phone: supplier.phone,
      whatsappPhone: supplier.whatsappPhone,
      notes: '',
      preferred: false,
      priority: retailerSupplierBook.length + 1,
      addedAt: new Date().toISOString(),
    }
    retailerSupplierBook.push(entry)
  }
  return entry
}

function moveRetailerSupplier(entry, requestedPriority) {
  const sortedEntries = [...retailerSupplierBook]
    .sort((left, right) => left.priority - right.priority || left.name.localeCompare(right.name))
  const currentIndex = sortedEntries.indexOf(entry)
  if (currentIndex < 0) return
  sortedEntries.splice(currentIndex, 1)
  sortedEntries.splice(Math.max(0, Math.min(requestedPriority - 1, sortedEntries.length)), 0, entry)
  sortedEntries.forEach((item, index) => { item.priority = index + 1 })
}

function connectRetailerToSupplier(supplier) {
  if (!retailerProfile) return
  if (!retailerProfile.supplierSlugs.includes(supplier.slug)) retailerProfile.supplierSlugs.push(supplier.slug)
  let retailer = supplier.retailers.find(item => normalizeIndianPhone(item.phone) === retailerProfile.phone)
  if (!retailer) {
    retailer = {
      id: `${supplier.slug}-retailer-${Date.now()}-${supplier.retailers.length}`,
      phone: retailerProfile.phone,
      shopName: retailerProfile.shopName,
      importedAt: new Date().toISOString(),
    }
    supplier.retailers.push(retailer)
  }
  supplier.pricingControl.retailerRules[retailer.id] ||= { tier: 'B', paymentTerms: 'inherit', minimumOrderValue: 0 }
}

export function addDemoRetailerSupplier(input) {
  const notes = typeof input.notes === 'string' ? input.notes.trim() : ''
  if (notes.length > 500) return { error: 'Supplier notes must be 500 characters or fewer.', status: 400 }
  if (input.supplierSlug !== undefined) {
    const supplier = supplierBySlug(input.supplierSlug)
    if (!supplier) return { error: 'Choose a wholesaler from the available supplier list.', status: 404 }
    if ((input.preferred !== undefined && typeof input.preferred !== 'boolean') ||
      (input.priority !== undefined && (!Number.isInteger(input.priority) || input.priority < 1 || input.priority > 100))) {
      return { error: 'Supplier preference and priority from 1 to 100 must be valid.', status: 400 }
    }
    if (retailerSupplierBook.some(entry => entry.supplierSlug === supplier.slug)) {
      return { error: 'This wholesaler is already in your supplier book.', status: 409 }
    }
    const entry = ensureRetailerBookEntry(supplier.slug)
    entry.notes = notes
    entry.preferred = input.preferred ?? entry.preferred
    if (input.priority !== undefined) moveRetailerSupplier(entry, input.priority)
    connectRetailerToSupplier(supplier)
    addAuditEvent('retailer_supplier_added', 'supplier', supplier.slug, { source: 'supplier_directory' })
    return { data: retailerSupplierDetails(entry) }
  }

  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const phone = typeof input.phone === 'string' ? input.phone.trim() : ''
  const normalizedPhone = normalizeIndianPhone(phone)
  if (!name || name.length > 120 || !normalizedPhone ||
    (input.whatsappPhone !== undefined && (typeof input.whatsappPhone !== 'string' || (input.whatsappPhone && !normalizeIndianPhone(input.whatsappPhone)))) ||
    typeof input.preferred !== 'boolean' || !Number.isInteger(input.priority) || input.priority < 1 || input.priority > 100) {
    return { error: 'Enter the wholesaler name, a valid Indian mobile number, preference, and priority from 1 to 100.', status: 400 }
  }
  if (retailerSupplierBook.some(entry => entry.phone && normalizeIndianPhone(entry.phone) === normalizedPhone)) {
    return { error: 'This phone number is already in your supplier book.', status: 409 }
  }
  const matchedSupplier = suppliers.find(supplier =>
    [supplier.phone, supplier.whatsappPhone].some(value => value && normalizeIndianPhone(value) === normalizedPhone))
  if (matchedSupplier) {
    if (retailerSupplierBook.some(entry => entry.supplierSlug === matchedSupplier.slug)) {
      return { error: 'This wholesaler is already in your supplier book.', status: 409 }
    }
    const entry = ensureRetailerBookEntry(matchedSupplier.slug)
    entry.notes = notes
    entry.preferred = input.preferred
    moveRetailerSupplier(entry, input.priority)
    connectRetailerToSupplier(matchedSupplier)
    return { data: retailerSupplierDetails(entry) }
  }
  const entry = {
    id: `retailer-contact-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    supplierSlug: null,
    name,
    phone: normalizedPhone,
    whatsappPhone: input.whatsappPhone ? normalizeIndianPhone(input.whatsappPhone) : normalizedPhone,
    notes,
    preferred: input.preferred,
    priority: input.priority,
    addedAt: new Date().toISOString(),
  }
  retailerSupplierBook.push(entry)
  moveRetailerSupplier(entry, entry.priority)
  addAuditEvent('retailer_supplier_added', 'supplier_contact', entry.id, { name: entry.name, invited: false })
  return { data: retailerSupplierDetails(entry) }
}

export function updateDemoRetailerSupplier(entryId, input) {
  const entry = retailerSupplierBook.find(item => item.id === entryId)
  if (!entry) return { error: 'Supplier book entry not found.', status: 404 }
  if ((input.notes !== undefined && (typeof input.notes !== 'string' || input.notes.trim().length > 500)) ||
    (input.preferred !== undefined && typeof input.preferred !== 'boolean') ||
    (input.priority !== undefined && (!Number.isInteger(input.priority) || input.priority < 1 || input.priority > 100))) {
    return { error: 'Notes must be 500 characters or fewer; preference and priority must be valid.', status: 400 }
  }
  if (input.notes !== undefined) entry.notes = input.notes.trim()
  if (input.preferred !== undefined) entry.preferred = input.preferred
  if (input.priority !== undefined) moveRetailerSupplier(entry, input.priority)
  addAuditEvent('retailer_supplier_updated', 'supplier', entry.supplierSlug || entry.id, {
    preferred: entry.preferred,
    priority: entry.priority,
  })
  return { data: retailerSupplierDetails(entry) }
}

export function saveDemoRetailerProfile(input) {
  const phone = typeof input.phone === 'string' ? normalizeIndianPhone(input.phone) : ''
  const gstin = typeof input.gstin === 'string' ? input.gstin.trim().toUpperCase() : ''
  const categories = input.categories
  const photo = input.photo ?? ''
  const photoPattern = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/
  const photoMatch = typeof photo === 'string' ? photoPattern.exec(photo) : null
  if (!phone || typeof input.shopName !== 'string' || !input.shopName.trim() || input.shopName.trim().length > 120 ||
    typeof input.address !== 'string' || !input.address.trim() || input.address.trim().length > 400 ||
    typeof input.pincode !== 'string' || !/^\d{6}$/.test(input.pincode) ||
    (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin)) ||
    !Array.isArray(categories) || categories.length < 1 || categories.length > 20 ||
    categories.some(category => typeof category !== 'string' || !category.trim() || category.trim().length > 60) ||
    new Set(categories.map(category => category.trim().toLowerCase())).size !== categories.length ||
    (photo && (!photoMatch || photo.length > 60000 || !Buffer.from(photoMatch[1], 'base64').length ||
      Buffer.from(photoMatch[1], 'base64').toString('base64') !== photoMatch[1]))) {
    return { error: 'Enter a valid Indian mobile, shop name, address, six-digit pincode, categories, optional GSTIN, and a small shop photo.', status: 400 }
  }
  if (retailerProfile && retailerProfile.phone !== phone && retailerProfile.shopName) {
    return { error: 'This prototype has one shared retailer profile. Reset the demo before setting up another retailer.', status: 409 }
  }
  retailerProfile = {
    phone,
    shopName: input.shopName.trim(),
    address: input.address.trim(),
    pincode: input.pincode,
    gstin,
    photo: photo || (retailerProfile?.phone === phone ? retailerProfile.photo : ''),
    categories: [...new Set(categories.map(category => category.trim()))],
    supplierSlugs: retailerProfile?.supplierSlugs || [],
    updatedAt: new Date().toISOString(),
  }
  addAuditEvent('retailer_profile_saved', 'retailer', retailerProfile.shopName, { pincode: retailerProfile.pincode })
  return { data: getDemoBootstrap().retailerProfile }
}

export function connectDemoRetailerSuppliers(input) {
  if (!retailerProfile) return { error: 'Save the retailer shop profile before connecting suppliers.', status: 409 }
  if (!Array.isArray(input.phones) || input.phones.length > 50 ||
    input.phones.some(phone => typeof phone !== 'string' || phone.length > 32)) {
    return { error: 'Enter up to 50 valid wholesaler phone numbers.', status: 400 }
  }
  const phones = []
  for (const phone of input.phones) {
    const normalized = normalizeIndianPhone(phone)
    if (!normalized) return { error: 'Enter valid 10-digit Indian mobile numbers for wholesalers.', status: 400 }
    phones.push(normalized)
  }
  const invitedSlug = input.invitedSupplierSlug || ''
  if (invitedSlug && !supplierBySlug(invitedSlug)) return { error: 'This wholesaler invitation is not valid.', status: 404 }
  const matchedSuppliers = new Set([...retailerProfile.supplierSlugs, ...(invitedSlug ? [invitedSlug] : [])])
  const unmatchedPhones = []
  for (const phone of new Set(phones)) {
    const supplier = suppliers.find(item => [item.phone, item.whatsappPhone]
      .some(contact => contact && normalizeIndianPhone(contact) === phone))
    if (supplier) matchedSuppliers.add(supplier.slug)
    else unmatchedPhones.push(phone)
  }
  for (const slug of matchedSuppliers) {
    const supplier = supplierBySlug(slug)
    ensureRetailerBookEntry(slug)
    connectRetailerToSupplier(supplier)
  }
  retailerProfile.supplierSlugs = [...matchedSuppliers]
  retailerProfile.updatedAt = new Date().toISOString()
  addAuditEvent('retailer_suppliers_connected', 'retailer', retailerProfile.phone, {
    suppliers: [...matchedSuppliers],
    unmatchedPhones,
  })
  return {
    data: {
      suppliers: [...matchedSuppliers].map(slug => publicSupplier(supplierBySlug(slug))),
      unmatchedPhones,
      retailerProfile: getDemoBootstrap().retailerProfile,
    },
  }
}

export function listDemoAuditTrail() {
  return { data: structuredClone(auditTrail) }
}

export function createDemoBranch(input) {
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100 ||
    typeof input.address !== 'string' || input.address.trim().length > 240 ||
    typeof input.pincode !== 'string' || (input.pincode && !/^\d{6}$/.test(input.pincode))) {
    return { error: 'Enter a branch name, address under 240 characters, and a valid six-digit pincode.', status: 400 }
  }
  if (branches.some(branch => branch.name.toLowerCase() === input.name.trim().toLowerCase())) {
    return { error: 'A branch with that name already exists.', status: 409 }
  }
  const branch = {
    id: `branch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    address: input.address.trim(),
    pincode: input.pincode,
    warehouses: [],
    createdAt: new Date().toISOString(),
  }
  branches.push(branch)
  addAuditEvent('branch_created', 'branch', branch.id, { name: branch.name })
  return { data: { branches: structuredClone(branches), branch: structuredClone(branch) } }
}

export function createDemoWarehouse(branchId, input) {
  const branch = branches.find(item => item.id === branchId)
  if (!branch) return { error: 'Select an existing branch.', status: 404 }
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100 ||
    typeof input.address !== 'string' || input.address.trim().length > 240) {
    return { error: 'Enter a warehouse name and address under 240 characters.', status: 400 }
  }
  if (branch.warehouses.some(warehouse => warehouse.name.toLowerCase() === input.name.trim().toLowerCase())) {
    return { error: 'A warehouse with that name already exists at this branch.', status: 409 }
  }
  const warehouse = {
    id: `warehouse-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    address: input.address.trim(),
    createdAt: new Date().toISOString(),
  }
  branch.warehouses.push(warehouse)
  addAuditEvent('warehouse_created', 'warehouse', warehouse.id, { branch: branch.name, name: warehouse.name })
  return { data: { branches: structuredClone(branches), warehouse: structuredClone(warehouse) } }
}

export function getDemoSupplierPricing(slug) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  return { data: { pricingControl: structuredClone(supplier.pricingControl) } }
}

export function getDemoSupplierRfq(slug) {
  const supplier = supplierBySlug(slug)
  if (!supplier || !order.supplierSlugs.includes(slug)) return { error: 'This supplier is not part of the demo request.', status: 404 }
  return {
    data: {
      order: publicOrder(),
      retailerId: order.retailerIds[slug] || null,
      response: structuredClone(order.supplierResponses[slug] || { status: 'requested' }),
      autoQuoteDraft: structuredClone(autoQuoteDrafts.get(slug) || null),
    },
  }
}

export function resetDemoState() {
  orderContexts.clear()
  activeOrderId = 'demo-001'
  nextOrderNumber = 1
  orderContexts.set(activeOrderId, createOrderContext(activeOrderId))
  suppliers.splice(0, suppliers.length, ...structuredClone(initialSuppliers))
  catalogue.splice(0, catalogue.length, ...structuredClone(initialCatalogue))
  schemes.splice(0, schemes.length, ...structuredClone(initialSchemes))
  Object.assign(order, structuredClone(initialOrder))
  quotes.splice(0, quotes.length, ...structuredClone(initialQuotes))
  retailerReviews.splice(0, retailerReviews.length)
  orderDisputes.splice(0, orderDisputes.length)
  branches.splice(0, branches.length)
  auditTrail.splice(0, auditTrail.length)
  retailerProfile = null
  retailerSupplierBook.splice(0, retailerSupplierBook.length)
  supplierQuoteHistory.splice(0, supplierQuoteHistory.length)
  supplierDeliveryHistory.splice(0, supplierDeliveryHistory.length)
  Object.assign(followupSettings, structuredClone(initialFollowupSettings))
  orderDrafts.splice(0, orderDrafts.length)
  orderTemplates.splice(0, orderTemplates.length)
  recurringOrders.splice(0, recurringOrders.length)
  orderHistory.splice(0, orderHistory.length)
  return getDemoBootstrap()
}

function indiaTime(value) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  return Number(parts.find(part => part.type === 'hour').value) * 60 +
    Number(parts.find(part => part.type === 'minute').value)
}

function isWithinQuietHours(value) {
  const current = indiaTime(value)
  const start = Number(followupSettings.quietHours.start.slice(0, 2)) * 60 + Number(followupSettings.quietHours.start.slice(3))
  const end = Number(followupSettings.quietHours.end.slice(0, 2)) * 60 + Number(followupSettings.quietHours.end.slice(3))
  return start > end ? current >= start || current < end : current >= start && current < end
}

function indiaDateKey(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  return `${parts.find(part => part.type === 'year').value}-${parts.find(part => part.type === 'month').value}-${parts.find(part => part.type === 'day').value}`
}

function automatedMessageCountToday(now) {
  const today = indiaDateKey(now)
  return notifications.filter(item =>
    item.type.startsWith('followup_') && indiaDateKey(new Date(item.createdAt)) === today,
  ).length + followupDrafts.filter(item =>
    item.status === 'approved' && indiaDateKey(new Date(item.approvedAt)) === today,
  ).length
}

function queueAutomatedAlert(key, recipient, title, detail, now) {
  if (followupEventKeys.has(key) || isWithinQuietHours(now) ||
    automatedMessageCountToday(now) >= followupSettings.dailyMessageCap) return
  followupEventKeys.add(key)
  addNotification(recipient, `followup_${key.split(':')[0]}`, title, detail)
}

function evaluateAutomatedFollowups(now = new Date()) {
  if (!order.createdAt || !order.items.length) return
  const nowMs = now.getTime()
  const orderKey = order.createdAt
  const pendingSupplierSlugs = order.supplierSlugs.filter(slug =>
    !quotes.some(quote => quote.supplierSlug === slug) &&
    !['rejected', 'quoted'].includes(order.supplierResponses[slug]?.status),
  )

  if (followupSettings.enabled.quoteDeadline && order.status === 'requested' &&
    Number.isFinite(Date.parse(order.expiresAt)) &&
    nowMs >= Date.parse(order.expiresAt) - 2 * 60 * 60 * 1000 && nowMs <= Date.parse(order.expiresAt)) {
    for (const slug of pendingSupplierSlugs) {
      queueAutomatedAlert(
        `quote_deadline:${orderKey}:${slug}:${order.expiresAt}`,
        'supplier',
        'Quote deadline approaching',
        `${supplierBySlug(slug)?.name || 'A supplier'}: respond to ${order.reference} before the quote request expires.`,
        now,
      )
    }
  }

  const approvedEvent = order.timeline.find(event => event.status === 'approved')
  if (followupSettings.enabled.stockConfirmation && order.status === 'approved' && approvedEvent &&
    nowMs >= Date.parse(approvedEvent.at) + 60 * 60 * 1000) {
    queueAutomatedAlert(
      `stock_confirmation:${orderKey}:${approvedEvent.at}`,
      'supplier',
      'Confirm stock for the approved order',
      `${order.reference} was approved over an hour ago. Confirm stock and the fulfilment plan with the retailer.`,
      now,
    )
  }

  const chosenQuote = quotes.find(quote => quote.supplierSlug === order.chosenSupplierSlug)
  const promisedDelivery = chosenQuote?.lineDetails?.find(line => line.deliveryDate)?.deliveryDate || chosenQuote?.deliveryDate
  if (followupSettings.enabled.overdueDispatch &&
    ['approved', 'confirmed', 'preparing', 'ready_for_pickup', 'packed'].includes(order.status) &&
    promisedDelivery && nowMs > Date.parse(promisedDelivery)) {
    queueAutomatedAlert(
      `overdue_dispatch:${orderKey}:${order.chosenSupplierSlug}:${promisedDelivery}`,
      'supplier',
      'Dispatch update overdue',
      `${order.reference} has passed its quoted delivery time and is not marked dispatched. Update the retailer.`,
      now,
    )
  }

  const completedEvent = [...order.timeline].reverse().find(event => ['received', 'delivered'].includes(event.status))
  const reorderDays = Number(followupSettings.reorderIntervalDays)
  if (followupSettings.enabled.reorderDue && completedEvent &&
    Number.isInteger(reorderDays) && reorderDays >= 1 &&
    nowMs >= Date.parse(completedEvent.at) + reorderDays * 24 * 60 * 60 * 1000) {
    const key = `reorder_due:${orderKey}:${completedEvent.at}:${reorderDays}`
    if (!followupDrafts.some(item => item.key === key)) {
      const retailer = order.retailerName.trim() || 'Your shop'
      followupDrafts.unshift({
        id: `followup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        key,
        type: 'reorder_due',
        status: 'pending_approval',
        title: 'Reorder reminder is due',
        message: `Hello from ${retailer}. It may be time to review your next order. Would you like to prepare a new quote request?`,
        createdAt: now.toISOString(),
      })
    }
  }
}

export function getDemoFollowupSettings() {
  return { data: structuredClone(followupSettings) }
}

export function updateDemoFollowupSettings(input) {
  const { enabled, quietHours, dailyMessageCap, reorderIntervalDays } = input
  const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  if (!enabled || typeof enabled !== 'object' ||
    ['quoteDeadline', 'stockConfirmation', 'overdueDispatch', 'reorderDue'].some(key => typeof enabled[key] !== 'boolean') ||
    !quietHours || !validTime(quietHours.start) || !validTime(quietHours.end) ||
    !Number.isInteger(dailyMessageCap) || dailyMessageCap < 1 || dailyMessageCap > 20 ||
    !(reorderIntervalDays === '' || (Number.isInteger(reorderIntervalDays) && reorderIntervalDays >= 1 && reorderIntervalDays <= 365)) ||
    (enabled.reorderDue && !reorderIntervalDays)) {
    return { error: 'Choose valid follow-up rules, quiet hours, a daily cap from 1 to 20, and a reorder interval when reorder reminders are enabled.', status: 400 }
  }
  Object.assign(followupSettings, {
    enabled: { ...enabled },
    quietHours: { ...quietHours },
    dailyMessageCap,
    reorderIntervalDays,
  })
  return getDemoFollowupSettings()
}

export function listDemoFollowups() {
  evaluateAutomatedFollowups()
  return { data: structuredClone(currentOrderContext().followupDrafts) }
}

export function approveDemoFollowup(id, input) {
  evaluateAutomatedFollowups()
  const draft = followupDrafts.find(item => item.id === id)
  if (!draft) return { error: 'Follow-up draft not found.', status: 404 }
  if (draft.status !== 'pending_approval') return { error: 'This follow-up draft has already been reviewed.', status: 409 }
  if (isWithinQuietHours(new Date())) return { error: 'Quiet hours are active. Review this message after quiet hours.', status: 409 }
  if (automatedMessageCountToday(new Date()) >= followupSettings.dailyMessageCap) {
    return { error: 'The daily message cap has been reached. Try again tomorrow.', status: 429 }
  }
  if (typeof input.message !== 'string' || !input.message.trim() || input.message.trim().length > 500) {
    return { error: 'Review a message between 1 and 500 characters before approving.', status: 400 }
  }
  draft.message = input.message.trim()
  draft.status = 'approved'
  draft.approvedAt = new Date().toISOString()
  addNotification('retailer', 'reorder_draft_approved', 'Reorder reminder approved', 'Your message is approved in the prototype. No external message was sent.')
  return { data: structuredClone(draft) }
}

function buildSupplierQuoteDraft(supplier, tierSettings, matchedProducts, items) {
  const prices = items.map((item, index) => {
    const product = matchedProducts[index]
    return product
      ? Math.round(product.price * (1 + tierSettings.priceAdjustmentPercent / 100) * 100) / 100
      : 0
  })
  const lineDetails = items.map((item, index) => {
    const product = matchedProducts[index]
    const minimum = product ? supplier.pricingControl.productMinimums[product.id] : undefined
    const stockStatus = !product || product.stock <= 0 ? 'unavailable' : product.stock < item.quantity ? 'partial' : 'available'
    return {
      stockStatus,
      availableQuantity: product?.stock || 0,
      deliveryDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      moq: `${minimum || 1} ${item.unit}`,
    }
  })
  const itemTotal = prices.reduce((total, price, index) => total + price * items[index].quantity, 0)
  const freightSettings = supplier.pricingControl.freight
  const freight = freightSettings.type === 'flat' ? freightSettings.flatFee
    : freightSettings.type === 'free_above' && itemTotal < freightSettings.freeAbove ? freightSettings.flatFee
      : 0
  const terms = { advance: 'Advance payment', net7: '7 days credit', net15: '15 days credit' }
  return {
    prices,
    moq: lineDetails.map(detail => detail.moq),
    lineDetails,
    freight,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: lineDetails[0]?.deliveryDate,
    paymentTerms: terms[tierSettings.paymentTerms],
  }
}

export function createDemoRfq(input) {
  const { message, items, supplierSlugs, retailerIds = {}, retailerName = '', deliveryAddress = {}, branchId = '', warehouseId = '' } = input
  if (typeof message !== 'string' || !message.trim() || message.length > 2000 ||
    !Array.isArray(items) || items.length < 1 || items.length > 50 ||
    items.some(item => !item || typeof item !== 'object' ||
      typeof item.brand !== 'string' || !item.brand.trim() || item.brand.length > 100 ||
      typeof item.product !== 'string' || !item.product.trim() || item.product.length > 160 ||
      typeof item.pack !== 'string' || !item.pack.trim() || item.pack.length > 120 ||
      typeof item.unit !== 'string' || !item.unit.trim() || item.unit.length > 32 ||
      !Number.isInteger(item.quantity) || item.quantity < 1)) {
    return { error: 'Provide an order message and 1–50 complete, valid line items.', status: 400 }
  }
  if (!Array.isArray(supplierSlugs) || supplierSlugs.length < 1 || supplierSlugs.length > suppliers.length ||
    new Set(supplierSlugs).size !== supplierSlugs.length ||
    supplierSlugs.some(slug => !supplierBySlug(slug))) {
    return { error: 'Select at least one existing demo supplier.', status: 400 }
  }
  if (!retailerIds || typeof retailerIds !== 'object' || Array.isArray(retailerIds) ||
    Object.entries(retailerIds).some(([slug, retailerId]) =>
      !supplierSlugs.includes(slug) || typeof retailerId !== 'string' ||
      !supplierBySlug(slug).retailers.some(retailer => retailer.id === retailerId)
    )) {
    return { error: 'Choose a retailer already connected to each selected supplier.', status: 400 }
  }
  if (branchId && !branches.some(branch => branch.id === branchId)) {
    return { error: 'Choose a branch configured in workspace settings.', status: 400 }
  }
  const selectedBranch = branches.find(branch => branch.id === branchId)
  if (warehouseId && !selectedBranch?.warehouses.some(warehouse => warehouse.id === warehouseId)) {
    return { error: 'Choose a warehouse assigned to the selected branch.', status: 400 }
  }

  order.id = currentOrderContextId()
  order.reference = `OB-${order.id.slice(5).padStart(6, '0')}`
  order.retailerName = typeof retailerName === 'string' ? retailerName.trim().slice(0, 120) : ''
  order.message = message.trim()
  order.branchId = branchId || ''
  order.branchName = selectedBranch?.name || ''
  order.warehouseId = warehouseId || ''
  order.warehouseName = selectedBranch?.warehouses.find(warehouse => warehouse.id === warehouseId)?.name || ''
  order.items = items.map((item, index) => ({
    id: `draft-${index + 1}`,
    brand: item.brand.trim(),
    product: item.product.trim(),
    pack: item.pack.trim(),
    quantity: item.quantity,
    unit: item.unit.trim(),
    uncertain: Boolean(item.uncertain),
  }))
  order.supplierSlugs = [...supplierSlugs]
  order.status = 'requested'
  order.deliveryAddress = {
    address: typeof deliveryAddress.address === 'string' ? deliveryAddress.address.trim().slice(0, 240) : '',
    pincode: typeof deliveryAddress.pincode === 'string' && /^\d{6}$/.test(deliveryAddress.pincode) ? deliveryAddress.pincode : '',
    deliveryDate: typeof deliveryAddress.deliveryDate === 'string' && isValidCalendarDate(deliveryAddress.deliveryDate)
      ? deliveryAddress.deliveryDate
      : '',
  }
  order.invoice = null
  order.payment = { paidAmount: null, creditLimit: null, dueDate: '', upiId: '', lastReminderAt: null }
  order.deliveryProof = null
  order.fulfilledQuantities = null
  order.shortages = []
  order.retailerIds = { ...retailerIds }
  order.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  order.supplierResponses = {}
  order.counterOffers = []
  order.chosenSupplierSlug = null
  order.createdAt = new Date().toISOString()
  order.timeline = [{ status: 'requested', label: 'Quote request sent', detail: `Shared with ${supplierSlugs.length} existing supplier${supplierSlugs.length === 1 ? '' : 's'}`, at: order.createdAt, actor: 'retailer' }]
  addAuditEvent('rfq_created', 'order', order.id, { reference: order.reference, status: order.status, branch: order.branchName || '' })
  quotes.splice(0, quotes.length)
  retailerReviews.splice(0, retailerReviews.length)
  orderDisputes.splice(0, orderDisputes.length)
  notifications.splice(0, notifications.length)
  followupDrafts.splice(0, followupDrafts.length)
  followupEventKeys.clear()
  autoQuoteDrafts.clear()
  for (const slug of supplierSlugs) {
    const supplier = supplierBySlug(slug)
    const retailerId = retailerIds[slug]
    const controls = supplier.pricingControl.quoteControls
    const retailer = supplier.retailers.find(item => item.id === retailerId)
    const retailerRule = supplier.pricingControl.retailerRules[retailerId]
    const tier = retailerRule?.tier || 'B'
    const tierSettings = supplier.pricingControl.tiers[tier]
    const matchedProducts = order.items.map(item => catalogue.find(product =>
      `${product.brand}|${product.product}|${product.pack}`.toLowerCase() ===
      `${item.brand}|${item.product}|${item.pack}`.toLowerCase(),
    ))
    const autoQuoteEligible = Boolean(controls.autoQuoteEnabled && retailer &&
      controls.trustedRetailerIds.includes(retailerId) &&
      order.items.every((item, index) => !item.uncertain &&
        controls.standardProductIds.includes(matchedProducts[index]?.id) &&
        tierSettings.visibleProductIds.includes(matchedProducts[index]?.id)))
    if (autoQuoteEligible) {
      const autoDraft = buildSupplierQuoteDraft(supplier, tierSettings, matchedProducts, order.items)
      if (controls.requireApproval) {
        autoQuoteDrafts.set(slug, autoDraft)
        order.supplierResponses[slug] = { status: 'auto_quote_pending_approval', updatedAt: order.createdAt }
      }
      if (!controls.requireApproval) {
        const quoteInput = { ...autoDraft, validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() }
        submitDemoQuote(slug, quoteInput)
      }
    } else {
      order.supplierResponses[slug] = { status: 'requested', updatedAt: order.createdAt }
    }
    addNotification('supplier', 'new_rfq', 'New quote request', `${order.retailerName} requested prices for ${order.reference} · ${supplier.name}.`)
  }
  return { data: publicOrder() }
}

export function submitDemoQuote(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier || !order.supplierSlugs.includes(slug)) return { error: 'This supplier is not part of the demo request.', status: 404 }
  if (['approved', 'preparing', 'ready_for_pickup', 'received', 'confirmed', 'packed', 'dispatched', 'delivered'].includes(order.status)) return { error: 'This request is already closed.', status: 409 }
  if (!Array.isArray(input.prices) || input.prices.length !== order.items.length ||
    input.prices.some(price => !Number.isFinite(price) || price < 0)) {
    return { error: 'Provide a non-negative unit price for every requested item.', status: 400 }
  }
  if (!Array.isArray(input.moq) || input.moq.length !== order.items.length ||
    input.moq.some(moq => typeof moq !== 'string' || !moq.trim() || moq.length > 100)) {
    return { error: 'Provide a minimum order quantity for every requested item.', status: 400 }
  }
  if (input.lineDetails !== undefined && (!Array.isArray(input.lineDetails) || input.lineDetails.length !== order.items.length ||
    input.lineDetails.some((line, index) => !line || !['available', 'partial', 'unavailable'].includes(line.stockStatus) ||
      !Number.isInteger(line.availableQuantity) || line.availableQuantity < 0 || line.availableQuantity > 1000000 ||
      (line.deliveryDate !== undefined && (typeof line.deliveryDate !== 'string' || Number.isNaN(Date.parse(line.deliveryDate))))))) {
    return { error: 'Confirm stock quantity and a valid delivery date for every quote line.', status: 400 }
  }
  for (const [key, max] of [['freight', 10000000], ['gst', 10000000], ['discount', 10000000]]) {
    if (!Number.isFinite(input[key]) || input[key] < 0 || input[key] > max) {
      return { error: `${key} must be a non-negative amount.`, status: 400 }
    }
  }
  if (typeof input.paymentTerms !== 'string' || !input.paymentTerms.trim() || input.paymentTerms.length > 300 ||
    typeof input.deliveryLabel !== 'string' || !input.deliveryLabel.trim() || input.deliveryLabel.length > 120 ||
    typeof input.validUntil !== 'string' || Number.isNaN(Date.parse(input.validUntil))) {
    return { error: 'Provide delivery details, payment terms, and a valid quote expiry date.', status: 400 }
  }
  const itemTotal = input.prices.reduce((total, price, index) => total + price * order.items[index].quantity, 0)
  if (input.discount > itemTotal + input.freight + input.gst) return { error: 'Discount cannot exceed the quote total.', status: 400 }

  const quote = {
    supplierSlug: slug,
    confirmed: true,
    prices: [...input.prices],
    moq: input.moq.map(value => value.trim()),
    freight: input.freight,
    gst: input.gst,
    discount: input.discount,
    deliveryLabel: input.deliveryLabel.trim(),
    deliveryDate: input.deliveryDate && !Number.isNaN(Date.parse(input.deliveryDate)) ? new Date(input.deliveryDate).toISOString() : undefined,
    paymentTerms: input.paymentTerms.trim(),
    validUntil: new Date(input.validUntil).toISOString(),
    quotedAt: new Date().toISOString(),
    lineDetails: order.items.map((item, index) => {
      const line = input.lineDetails?.[index] || {}
      return {
        stockStatus: ['available', 'partial', 'unavailable'].includes(line.stockStatus) ? line.stockStatus : 'available',
        availableQuantity: Number.isInteger(line.availableQuantity) && line.availableQuantity >= 0 ? line.availableQuantity : item.quantity,
        deliveryDate: typeof line.deliveryDate === 'string' && !Number.isNaN(Date.parse(line.deliveryDate))
          ? new Date(line.deliveryDate).toISOString()
          : undefined,
      }
    }),
  }
  const existingIndex = quotes.findIndex(item => item.supplierSlug === slug)
  const existingQuote = existingIndex < 0 ? null : quotes[existingIndex]
  if (existingIndex < 0) quotes.push(quote)
  else quotes[existingIndex] = quote
  const observation = {
    orderReference: order.reference,
    supplierSlug: slug,
    responseMinutes: Math.max(0, Math.round((Date.parse(quote.quotedAt) - Date.parse(order.createdAt)) / 60000)),
    items: order.items.map((item, index) => ({
      key: `${item.brand}|${item.product}|${item.pack}`.trim().toLowerCase(),
      price: quote.prices[index],
    })),
  }
  const historyIndex = supplierQuoteHistory.findIndex(item =>
    item.orderReference === observation.orderReference && item.supplierSlug === slug)
  if (historyIndex < 0) supplierQuoteHistory.push(observation)
  else supplierQuoteHistory[historyIndex] = observation
  autoQuoteDrafts.delete(slug)
  order.supplierResponses[slug] = { status: 'quoted', updatedAt: quote.quotedAt }
  for (const offer of order.counterOffers) {
    if (offer.supplierSlug === slug && offer.status === 'pending') offer.status = 'answered'
  }
  if (order.supplierSlugs.every(supplierSlug => quotes.some(item => item.supplierSlug === supplierSlug))) order.status = 'quotes_ready'
  order.timeline.push({ status: 'quote_received', label: 'Quote received', detail: `${supplier.name} sent a quote`, at: quote.quotedAt, actor: 'supplier', supplierSlug: slug })
  addAuditEvent('quote_submitted', 'order', order.id, {
    reference: order.reference,
    supplier: supplier.name,
    total: quoteFor(slug).total,
    lines: order.items.map((item, index) => ({
      product: `${item.brand} ${item.product}`,
      previousPrice: existingQuote?.prices[index] ?? null,
      newPrice: quote.prices[index],
    })),
  })
  addNotification('retailer', 'quote_received', 'New supplier quote', `${supplier.name} sent a quote for ${order.reference}.`)
  return { data: { order: publicOrder(), quote: quoteFor(slug) } }
}

export function rejectDemoRfq(slug, input = {}) {
  const supplier = supplierBySlug(slug)
  if (!supplier || !order.supplierSlugs.includes(slug)) return { error: 'This supplier is not part of the demo request.', status: 404 }
  if (['approved', 'preparing', 'ready_for_pickup', 'received', 'confirmed', 'packed', 'dispatched', 'delivered'].includes(order.status)) return { error: 'This request is already closed.', status: 409 }
  if (typeof input.reason !== 'string' || input.reason.length > 240) return { error: 'Add a short reason under 240 characters.', status: 400 }
  const at = new Date().toISOString()
  order.supplierResponses[slug] = { status: 'rejected', reason: input.reason.trim(), updatedAt: at }
  order.timeline.push({ status: 'supplier_rejected', label: 'Supplier declined request', detail: `${supplier.name}${input.reason.trim() ? ` · ${input.reason.trim()}` : ''}`, at, actor: 'supplier', supplierSlug: slug })
  addAuditEvent('supplier_declined_rfq', 'order', order.id, { reference: order.reference, supplier: supplier.name })
  addNotification('retailer', 'quote_rejected', 'Supplier declined the request', `${supplier.name} could not quote ${order.reference}${input.reason.trim() ? `: ${input.reason.trim()}` : '.'}`)
  return { data: publicOrder() }
}

export function createDemoCounterOffer(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier || !order.supplierSlugs.includes(slug)) return { error: 'This supplier is not part of the demo request.', status: 404 }
  const quote = quotes.find(item => item.supplierSlug === slug)
  if (!quote) return { error: 'The supplier must send a quote before the retailer can make a counter-offer.', status: 409 }
  if (['approved', 'preparing', 'ready_for_pickup', 'received', 'confirmed', 'packed', 'dispatched', 'delivered'].includes(order.status)) return { error: 'This request is already closed.', status: 409 }
  if (order.counterOffers.some(offer => offer.supplierSlug === slug && offer.status === 'pending')) {
    return { error: 'A counter-offer is already waiting for this supplier.', status: 409 }
  }
  if (!Array.isArray(input.prices) || input.prices.length !== order.items.length ||
    input.prices.some(price => !Number.isFinite(price) || price < 0 || price > 10000000)) {
    return { error: 'Provide a valid counter price for every requested product.', status: 400 }
  }
  const offer = {
    id: `counter-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    supplierSlug: slug,
    prices: [...input.prices],
    note: typeof input.note === 'string' ? input.note.trim().slice(0, 240) : '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  order.counterOffers.push(offer)
  order.supplierResponses[slug] = { status: 'counter_offer_received', updatedAt: offer.createdAt }
  order.timeline.push({ status: 'counter_offer', label: 'Retailer sent a counter-offer', detail: `${order.retailerName} proposed revised unit prices`, at: offer.createdAt, actor: 'retailer', supplierSlug: slug })
  addAuditEvent('counter_offer_created', 'order', order.id, {
    reference: order.reference,
    supplier: supplier.name,
    lines: order.items.map((item, index) => ({ product: `${item.brand} ${item.product}`, previousPrice: quote.prices[index], newPrice: offer.prices[index] })),
  })
  addNotification('supplier', 'counter_offer', 'Retailer counter-offer', `${order.retailerName} proposed revised prices for ${order.reference}.`)
  return { data: publicOrder() }
}

export function respondDemoCounterOffer(slug, input) {
  const supplier = supplierBySlug(slug)
  const offer = order.counterOffers.find(item => item.supplierSlug === slug && item.status === 'pending')
  const quote = quotes.find(item => item.supplierSlug === slug)
  if (!supplier || !offer || !quote) return { error: 'There is no pending counter-offer for this supplier.', status: 404 }
  const action = input.action
  if (!['accept', 'revise', 'reject', 'floor'].includes(action)) return { error: 'Choose accept, revise, reject, or send floor prices.', status: 400 }
  const floorPrices = supplier.pricingControl.quoteControls.floorPrices
  let responsePrices
  if (action === 'accept' || action === 'floor') {
    responsePrices = offer.prices.map((price, index) => {
      const requestedItem = order.items[index]
      const productId = catalogue.find(product =>
        `${product.brand}|${product.product}|${product.pack}`.toLowerCase() ===
        `${requestedItem.brand}|${requestedItem.product}|${requestedItem.pack}`.toLowerCase(),
      )?.id
      const floor = floorPrices[productId]
      if (action === 'accept' && floor !== undefined && price < floor) return null
      return action === 'floor' ? Math.max(price, floor ?? 0) : price
    })
    if (responsePrices.includes(null)) return { error: 'The retailer price is below your saved floor. Use “Send floor prices” or revise the quote.', status: 400 }
  } else if (action === 'revise') {
    responsePrices = input.prices
    if (!Array.isArray(responsePrices) || responsePrices.length !== order.items.length ||
      responsePrices.some((price, index) => {
        const requestedItem = order.items[index]
        const productId = catalogue.find(product =>
          `${product.brand}|${product.product}|${product.pack}`.toLowerCase() ===
          `${requestedItem.brand}|${requestedItem.product}|${requestedItem.pack}`.toLowerCase(),
        )?.id
        return !Number.isFinite(price) || price < (floorPrices[productId] ?? 0) || price > 10000000
      })) {
      return { error: 'Revised prices must be valid and at or above your saved floor price.', status: 400 }
    }
  } else {
    offer.status = 'rejected'
    offer.respondedAt = new Date().toISOString()
    order.supplierResponses[slug] = { status: 'counter_rejected', updatedAt: offer.respondedAt }
    order.timeline.push({ status: 'counter_rejected', label: 'Supplier declined counter-offer', detail: `${supplier.name} kept the original quote`, at: offer.respondedAt, actor: 'supplier', supplierSlug: slug })
    addAuditEvent('counter_offer_rejected', 'order', order.id, { reference: order.reference, supplier: supplier.name })
    addNotification('retailer', 'counter_rejected', 'Counter-offer declined', `${supplier.name} kept the original quote for ${order.reference}.`)
    return { data: publicOrder() }
  }

  const floorAdjusted = action === 'floor' && responsePrices.some((price, index) => price > offer.prices[index])
  const previousPrices = [...quote.prices]
  quote.prices = responsePrices
  quote.quotedAt = new Date().toISOString()
  offer.status = floorAdjusted ? 'floor_countered' : 'accepted'
  offer.responsePrices = [...responsePrices]
  offer.respondedAt = quote.quotedAt
  order.supplierResponses[slug] = { status: offer.status, updatedAt: quote.quotedAt }
  order.timeline.push({ status: 'counter_answered', label: action === 'floor' ? 'Supplier sent floor-price response' : 'Supplier accepted counter-offer', detail: `${supplier.name} replied to the retailer counter-offer`, at: quote.quotedAt, actor: 'supplier', supplierSlug: slug })
  addAuditEvent('counter_offer_answered', 'order', order.id, {
    reference: order.reference,
    supplier: supplier.name,
    action,
    lines: order.items.map((item, index) => ({ product: `${item.brand} ${item.product}`, previousPrice: previousPrices[index], newPrice: responsePrices[index] })),
  })
  addNotification('retailer', 'counter_answered', 'Supplier replied to your counter-offer', `${supplier.name} replied to your proposed prices for ${order.reference}.`)
  return { data: publicOrder() }
}

export function extendDemoQuote(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier || !order.supplierSlugs.includes(slug)) return { error: 'This supplier is not part of the demo request.', status: 404 }
  const hours = input.hours
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) return { error: 'Choose an extension from 1 to 168 hours.', status: 400 }
  const quote = quotes.find(item => item.supplierSlug === slug)
  const now = Date.now()
  const currentExpiry = quote ? Date.parse(quote.validUntil) : Date.parse(order.expiresAt)
  if (quote && !Number.isFinite(currentExpiry)) return { error: 'The existing quote expiry is invalid.', status: 409 }
  if (!quote && !Number.isFinite(currentExpiry)) return { error: 'The request expiry is invalid.', status: 409 }
  const extendedUntil = new Date(Math.max(now, currentExpiry) + hours * 60 * 60 * 1000).toISOString()
  if (quote) quote.validUntil = extendedUntil
  else order.expiresAt = extendedUntil
  const at = new Date().toISOString()
  order.timeline.push({ status: 'expiry_extended', label: quote ? 'Quote expiry extended' : 'RFQ deadline extended', detail: `${supplier.name} extended the ${quote ? 'quote' : 'request'} by ${hours} hours`, at, actor: 'supplier', supplierSlug: slug })
  addNotification('retailer', 'quote_expiry_extended', 'Quote expiry extended', `${supplier.name} extended the ${quote ? 'quote' : 'request'} until ${new Date(extendedUntil).toLocaleString('en-IN')}.`)
  return { data: { order: publicOrder(), expiresAt: extendedUntil } }
}

export function approveDemoOrder(input) {
  if (input.approved !== true) return { error: 'Explicit retailer approval is required.', status: 400 }
  const quote = quotes.find(item => item.supplierSlug === input.supplierSlug)
  const supplier = supplierBySlug(input.supplierSlug)
  if (!quote || !supplier) return { error: 'Select a supplier with a confirmed quote.', status: 400 }
  if (['approved', 'preparing', 'ready_for_pickup', 'received', 'confirmed', 'packed', 'dispatched', 'delivered'].includes(order.status)) return { error: 'This demo order has already been approved.', status: 409 }
  order.status = 'approved'
  order.chosenSupplierSlug = supplier.slug
  order.payment.creditLimit = supplier.creditLimits[currentRetailerCreditKey(supplier.slug)] ?? null
  order.payment.upiId = supplier.upiId
  const at = new Date().toISOString()
  order.timeline.push({ status: 'approved', label: 'Order approved', detail: `${supplier.name} · Rs ${quoteFor(supplier.slug).total.toLocaleString('en-IN')}`, at, actor: 'retailer', supplierSlug: supplier.slug })
  addAuditEvent('order_approved', 'order', order.id, { reference: order.reference, supplier: supplier.name, total: quoteFor(supplier.slug).total })
  addNotification('supplier', 'order_approved', 'Retailer approved your quote', `${order.retailerName} approved your quote for ${order.reference}.`)
  return { data: publicOrder() }
}

export function updateDemoOrderStatus(status, details = {}) {
  const previousStatus = order.status
  const allowed = {
    confirmed: { from: ['approved'], label: 'Order confirmed', actor: 'supplier' },
    packed: { from: ['confirmed'], label: 'Order packed', actor: 'supplier' },
    dispatched: { from: ['packed'], label: 'Order dispatched', actor: 'supplier' },
    delivered: { from: ['dispatched'], label: 'Delivery confirmed', actor: 'supplier' },
    preparing: { from: ['approved'], label: 'Supplier preparing order', actor: 'supplier' },
    ready_for_pickup: { from: ['approved', 'preparing'], label: 'Ready for retailer pickup', actor: 'supplier' },
    received: { from: ['ready_for_pickup', 'delivered'], label: 'Retailer confirmed receipt', actor: 'retailer' },
  }
  const transition = allowed[status]
  if (!transition || !transition.from.includes(order.status)) return { error: 'That order status transition is not available yet.', status: 409 }
  if (status === 'dispatched' && order.shortages.some(shortage => shortage.status === 'pending')) {
    return { error: 'Wait for the retailer to decide on every proposed substitute before dispatch.', status: 409 }
  }
  if (status === 'dispatched' && details.fulfilledQuantities !== undefined) {
    if (!Array.isArray(details.fulfilledQuantities) || details.fulfilledQuantities.length !== order.items.length ||
      details.fulfilledQuantities.some((quantity, index) =>
        !Number.isInteger(quantity) || quantity < 0 || quantity > order.items[index].quantity)) {
      return { error: 'Enter a whole quantity packed for every order line, from zero up to the requested amount.', status: 400 }
    }
    order.fulfilledQuantities = [...details.fulfilledQuantities]
    refreshInvoiceMatching()
  }
  if (status === 'delivered') {
    const proof = details.deliveryProof
    if (!proof || !['photo', 'signature'].includes(proof.type) || typeof proof.value !== 'string') {
      return { error: 'Add a delivery photo or recipient signature before confirming delivery.', status: 400 }
    }
    if (proof.type === 'photo') {
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(proof.value)
      if (!match || proof.value.length > 700_000) {
        return { error: 'Choose a valid, compressed JPEG, PNG, or WebP delivery photo under 700 KB.', status: 400 }
      }
      const image = Buffer.from(match[2], 'base64')
      const validImage = match[1] === 'jpeg'
        ? image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff
        : match[1] === 'png'
          ? image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
          : image.length >= 12 && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP'
      if (!validImage || (proof.fileName !== undefined && (typeof proof.fileName !== 'string' || proof.fileName.length > 240))) {
        return { error: 'The delivery photo is invalid.', status: 400 }
      }
    } else if (!proof.value.trim() || proof.value.length > 240) {
      return { error: 'Add the recipient’s name or signature before confirming delivery.', status: 400 }
    }
    order.deliveryProof = {
      type: proof.type,
      value: proof.type === 'photo' ? proof.value : proof.value.trim(),
      ...(proof.type === 'photo' && proof.fileName ? { fileName: proof.fileName } : {}),
      at: new Date().toISOString(),
    }
  }
  order.status = status
  const at = new Date().toISOString()
  const detail = status === 'received' ? `${order.retailerName} confirmed receipt` : `${supplierBySlug(order.chosenSupplierSlug).name} updated the order`
  const timelineDetail = status === 'delivered'
    ? `${detail} · proof recorded by ${order.deliveryProof.type}`
    : detail
  order.timeline.push({ status, label: transition.label, detail: timelineDetail, at, actor: transition.actor, supplierSlug: order.chosenSupplierSlug })
  if (['delivered', 'received'].includes(status)) {
    const supplierSlug = order.chosenSupplierSlug
    const quote = quotes.find(item => item.supplierSlug === supplierSlug)
    const promisedDate = quote?.deliveryDate?.slice(0, 10) || ''
    const actualDate = at.slice(0, 10)
    const requestedQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0)
    const completedRecord = {
      orderReference: order.reference,
      supplierSlug,
      onTime: promisedDate ? actualDate <= promisedDate : null,
      fillRate: order.fulfilledQuantities && requestedQuantity > 0
        ? Math.round(order.fulfilledQuantities.reduce((sum, quantity) => sum + quantity, 0) / requestedQuantity * 100)
        : null,
    }
    const historyIndex = supplierDeliveryHistory.findIndex(item =>
      item.orderReference === completedRecord.orderReference && item.supplierSlug === supplierSlug)
    if (historyIndex < 0) supplierDeliveryHistory.push(completedRecord)
    else if (status === 'delivered') supplierDeliveryHistory[historyIndex] = completedRecord
  }
  addAuditEvent('order_status_changed', 'order', order.id, { reference: order.reference, from: previousStatus, to: status })
  addNotification(transition.actor === 'supplier' ? 'retailer' : 'supplier', 'order_status', transition.label, `${order.reference} · ${detail}.`)
  return { data: publicOrder() }
}

export function saveDemoInvoice(input) {
  if (!order.chosenSupplierSlug || !['approved', 'confirmed', 'packed'].includes(order.status)) {
    return { error: 'Invoice details can be added after approval and before dispatch.', status: 409 }
  }
  const { invoiceNumber, invoiceDate, gstin, fileName, fileData } = input
  if (typeof invoiceNumber !== 'string' || !invoiceNumber.trim() || invoiceNumber.trim().length > 40 ||
    !isValidCalendarDate(invoiceDate) ||
    typeof gstin !== 'string' || !/^[0-9A-Z]{15}$/.test(gstin.trim().toUpperCase()) ||
    typeof fileName !== 'string' || !fileName.trim() || fileName.trim().length > 180 ||
    typeof fileData !== 'string' || fileData.length > 700_000) {
    return { error: 'Enter an invoice number, valid date, 15-character GSTIN, and upload an invoice under 512 KB.', status: 400 }
  }
  const fileMatch = /^data:(application\/pdf|image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(fileData)
  if (!fileMatch) return { error: 'Upload a valid PDF, JPEG, or PNG invoice file.', status: 400 }
  const fileBytes = Buffer.from(fileMatch[2], 'base64')
  const validFile = fileMatch[1] === 'application/pdf'
    ? fileBytes.subarray(0, 5).toString('ascii') === '%PDF-'
    : fileMatch[1] === 'image/jpeg'
      ? fileBytes.length >= 3 && fileBytes[0] === 0xff && fileBytes[1] === 0xd8 && fileBytes[2] === 0xff
      : fileBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (!validFile) return { error: 'The invoice file is invalid.', status: 400 }
  const invoiceLines = input.lines
  if (invoiceLines !== undefined && (!Array.isArray(invoiceLines) || invoiceLines.length !== order.items.length ||
    invoiceLines.some(line => !line || typeof line.description !== 'string' || !line.description.trim() ||
      line.description.trim().length > 240 ||
      !Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > 1000000 ||
      !Number.isFinite(line.unitPrice) || line.unitPrice < 0 || line.unitPrice > 10000000))) {
    return { error: 'Enter a product description, whole quantity, and valid unit price for every invoice line.', status: 400 }
  }
  const matching = invoiceLines === undefined ? null : matchInvoiceLines(invoiceLines)
  order.invoice = {
    invoiceNumber: invoiceNumber.trim(),
    invoiceDate,
    gstin: gstin.trim().toUpperCase(),
    fileName: fileName.trim(),
    fileData,
    lines: invoiceLines ? invoiceLines.map(line => ({
      description: line.description.trim(),
      quantity: line.quantity,
      unitPrice: line.unitPrice,
    })) : null,
    matching,
    matchingStatus: matching ? (matching.every(line => line.matches) ? 'matched' : 'mismatch') : 'not_checked',
    savedAt: new Date().toISOString(),
  }
  addAuditEvent('invoice_saved', 'order', order.id, { reference: order.reference, invoiceNumber: order.invoice.invoiceNumber, matchingStatus: order.invoice.matchingStatus })
  order.timeline.push({ status: 'invoice_added', label: 'GST invoice details added', detail: `${order.invoice.invoiceNumber} · ${order.invoice.fileName}`, at: order.invoice.savedAt, actor: 'supplier', supplierSlug: order.chosenSupplierSlug })
  addNotification('retailer', 'invoice_added', 'Supplier added an invoice', `${supplierBySlug(order.chosenSupplierSlug).name} added GST invoice ${order.invoice.invoiceNumber} for ${order.reference}.`)
  return { data: publicOrder() }
}

export function submitDemoRetailerReview(slug, input) {
  if (!order.chosenSupplierSlug || slug !== order.chosenSupplierSlug) {
    return { error: 'Only the supplier who fulfilled this order can be reviewed.', status: 403 }
  }
  if (!['delivered', 'received'].includes(order.status)) {
    return { error: 'You can review a supplier after confirming delivery.', status: 409 }
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5 ||
    typeof input.comment !== 'string' || input.comment.trim().length > 500) {
    return { error: 'Choose a rating from 1 to 5 and keep your comment within 500 characters.', status: 400 }
  }
  if (retailerReviews.some(review => review.supplierSlug === slug && review.orderId === order.id)) {
    return { error: 'A rating has already been submitted for this order.', status: 409 }
  }
  const review = {
    id: `review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    orderId: order.id,
    orderReference: order.reference,
    supplierSlug: slug,
    retailerName: order.retailerName || 'Retailer',
    rating: input.rating,
    comment: input.comment.trim(),
    createdAt: new Date().toISOString(),
    reply: '',
    repliedAt: null,
  }
  retailerReviews.unshift(review)
  return { data: { retailerReviews: structuredClone(currentOrderContext().retailerReviews) } }
}

export function replyToDemoRetailerReview(slug, reviewId, input) {
  const review = retailerReviews.find(item => item.id === reviewId && item.supplierSlug === slug)
  if (!review) return { error: 'Review not found for this supplier.', status: 404 }
  if (typeof input.reply !== 'string' || !input.reply.trim() || input.reply.trim().length > 500) {
    return { error: 'Write a reply of up to 500 characters.', status: 400 }
  }
  review.reply = input.reply.trim()
  review.repliedAt = new Date().toISOString()
  return { data: { retailerReviews: structuredClone(currentOrderContext().retailerReviews) } }
}

export function createDemoDispute(input) {
  const slug = input.supplierSlug
  if (!order.chosenSupplierSlug || slug !== order.chosenSupplierSlug) {
    return { error: 'Choose the supplier responsible for this order.', status: 403 }
  }
  if (!['delivered', 'received'].includes(order.status)) {
    return { error: 'A dispute can be opened after the order is delivered.', status: 409 }
  }
  const categories = ['shortage', 'damaged', 'wrong_item', 'quality', 'invoice', 'delivery', 'other']
  if (!categories.includes(input.category) ||
    typeof input.description !== 'string' || input.description.trim().length < 8 || input.description.trim().length > 1000) {
    return { error: 'Select a dispute type and describe the issue in 8–1000 characters.', status: 400 }
  }
  const itemIndex = input.itemIndex == null ? null : input.itemIndex
  if ((['shortage', 'wrong_item'].includes(input.category) && !Number.isInteger(itemIndex)) ||
    (itemIndex != null && (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= order.items.length))) {
    return { error: 'Select the order line related to this claim.', status: 400 }
  }
  const claimedQuantity = input.claimedQuantity == null ? null : input.claimedQuantity
  if (claimedQuantity != null && (itemIndex == null || !Number.isInteger(claimedQuantity) ||
    claimedQuantity < 0 || claimedQuantity > order.items[itemIndex].quantity)) {
    return { error: 'Enter a whole claimed quantity from zero up to the ordered quantity.', status: 400 }
  }
  let photoProof = null
  if (input.photoProof != null) {
    const proof = input.photoProof
    const match = typeof proof?.dataUrl === 'string'
      ? /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(proof.dataUrl)
      : null
    const imageBytes = match ? Buffer.from(match[2], 'base64') : null
    const hasValidSignature = imageBytes && (
      (match[1] === 'jpeg' && imageBytes[0] === 0xff && imageBytes[1] === 0xd8 && imageBytes[2] === 0xff) ||
      (match[1] === 'png' && imageBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
      (match[1] === 'webp' && imageBytes.toString('ascii', 0, 4) === 'RIFF' && imageBytes.toString('ascii', 8, 12) === 'WEBP')
    )
    if (!proof || typeof proof.fileName !== 'string' || !proof.fileName.trim() || proof.fileName.length > 180 ||
      !match || !imageBytes.length || imageBytes.length > 150 * 1024 ||
      imageBytes.toString('base64') !== match[2] || !hasValidSignature) {
      return { error: 'Photo proof must be a JPEG, PNG, or WebP image smaller than 150 KB.', status: 400 }
    }
    photoProof = { fileName: proof.fileName.trim(), dataUrl: proof.dataUrl }
  }
  if (['shortage', 'damaged', 'wrong_item'].includes(input.category) && !photoProof) {
    return { error: 'Attach a photo as evidence for shortage, damage, or wrong-item claims.', status: 400 }
  }
  const createdAt = new Date().toISOString()
  const dispute = {
    id: `dispute-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    orderId: order.id,
    orderReference: order.reference,
    supplierSlug: slug,
    retailerName: order.retailerName || 'Retailer',
    category: input.category,
    description: input.description.trim(),
    itemIndex,
    item: itemIndex == null ? null : structuredClone(order.items[itemIndex]),
    claimedQuantity,
    photoProof,
    status: 'open',
    createdAt,
    supplierResponse: null,
    resolutionLog: [{ status: 'open', message: 'Dispute submitted by retailer.', actor: 'retailer', at: createdAt }],
  }
  orderDisputes.unshift(dispute)
  addAuditEvent('dispute_created', 'order', order.id, { reference: order.reference, category: dispute.category })
  return { data: { orderDisputes: disputeCopies() } }
}

export function updateDemoDispute(slug, disputeId, input) {
  const dispute = orderDisputes.find(item => item.id === disputeId && item.supplierSlug === slug)
  if (!dispute) return { error: 'Dispute not found for this supplier.', status: 404 }
  if (['resolved', 'accepted', 'credit_offered', 'rejected'].includes(dispute.status)) {
    return { error: 'This dispute already has a final supplier response.', status: 409 }
  }
  const actions = ['in_review', 'accepted', 'credit_offered', 'rejected']
  if (!actions.includes(input.status) ||
    typeof input.message !== 'string' || input.message.trim().length < 3 || input.message.trim().length > 500) {
    return { error: 'Choose a valid response and include a reason of 3–500 characters.', status: 400 }
  }
  if (input.status === 'credit_offered') {
    const total = quoteFor(slug)?.total
    if (!Number.isFinite(input.creditAmount) || input.creditAmount <= 0 || input.creditAmount > total) {
      return { error: 'Enter a credit note amount greater than Rs 0 and no higher than the order total.', status: 400 }
    }
  }
  const at = new Date().toISOString()
  dispute.status = input.status
  dispute.supplierResponse = {
    action: input.status,
    reason: input.message.trim(),
    creditAmount: input.status === 'credit_offered' ? input.creditAmount : null,
    at,
  }
  dispute.resolutionLog.push({
    status: input.status,
    message: input.message.trim(),
    actor: 'supplier',
    at,
  })
  addAuditEvent('dispute_response', 'order', order.id, { reference: order.reference, disputeId, status: input.status })
  return { data: { orderDisputes: disputeCopies() } }
}

export function respondToDemoCreditOffer(slug, disputeId, input) {
  const dispute = orderDisputes.find(item => item.id === disputeId && item.supplierSlug === slug)
  if (!dispute) return { error: 'Dispute not found for this supplier.', status: 404 }
  if (dispute.status !== 'credit_offered') return { error: 'There is no pending credit note offer for this dispute.', status: 409 }
  if (typeof input.accepted !== 'boolean' || typeof input.message !== 'string' || input.message.trim().length < 3 || input.message.trim().length > 500) {
    return { error: 'Accept or decline the offer and add a reason of 3–500 characters.', status: 400 }
  }
  const at = new Date().toISOString()
  dispute.status = input.accepted ? 'resolved' : 'in_review'
  dispute.resolutionLog.push({
    status: input.accepted ? 'credit_accepted' : 'credit_declined',
    message: input.message.trim(),
    actor: 'retailer',
    at,
  })
  addAuditEvent(input.accepted ? 'credit_offer_accepted' : 'credit_offer_declined', 'order', order.id, { reference: order.reference, disputeId })
  return { data: { orderDisputes: disputeCopies() } }
}

export function getDemoDisputePhoto(slug, disputeId) {
  const dispute = orderDisputes.find(item => item.id === disputeId && item.supplierSlug === slug)
  if (!dispute || !dispute.photoProof) return { error: 'Photo proof not found for this dispute.', status: 404 }
  return { data: structuredClone(dispute.photoProof) }
}

export function updateDemoPayment(slug, input) {
  if (!order.chosenSupplierSlug) {
    return { error: 'Payment tracking is available after the retailer approves the order.', status: 409 }
  }
  if (slug !== order.chosenSupplierSlug) {
    return { error: 'Only the supplier selected for this order can update its payment record.', status: 403 }
  }
  if (!['approved', 'confirmed', 'packed', 'dispatched', 'delivered', 'received'].includes(order.status)) {
    return { error: 'Payment tracking is available after the retailer approves the order.', status: 409 }
  }
  const total = quoteFor(slug)?.total
  if (!Number.isFinite(total)) return { error: 'A confirmed order total is required to track payment.', status: 409 }

  const hasPaidAmount = Object.hasOwn(input, 'paidAmount')
  const hasCreditLimit = Object.hasOwn(input, 'creditLimit')
  const hasDueDate = Object.hasOwn(input, 'dueDate')
  const hasUpiId = Object.hasOwn(input, 'upiId')
  if (hasPaidAmount && (!Number.isFinite(input.paidAmount) || input.paidAmount < 0 || input.paidAmount > total)) {
    return { error: `Enter a payment amount between Rs 0 and ${total.toLocaleString('en-IN')}.`, status: 400 }
  }
  if (hasCreditLimit && (!Number.isFinite(input.creditLimit) || input.creditLimit < 0 || input.creditLimit > 100000000)) {
    return { error: 'Credit limit must be between Rs 0 and Rs 10,00,00,000.', status: 400 }
  }
  if (hasDueDate && !isValidCalendarDate(input.dueDate)) {
    return { error: 'Enter a valid payment due date.', status: 400 }
  }
  if (hasUpiId && (typeof input.upiId !== 'string' || (input.upiId && !/^[\w.-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(input.upiId)))) {
    return { error: 'Enter a valid UPI ID or leave it blank.', status: 400 }
  }

  if (input.reminder === true) {
    const now = Date.now()
    const lastReminderAt = order.payment.lastReminderAt ? Date.parse(order.payment.lastReminderAt) : 0
    if (lastReminderAt && now - lastReminderAt < 24 * 60 * 60 * 1000) {
      return { error: 'A payment reminder was already prepared in the last 24 hours.', status: 429 }
    }
    if (order.payment.paidAmount >= total) {
      return { error: 'This invoice is fully paid; no reminder is needed.', status: 409 }
    }
    order.payment.lastReminderAt = new Date(now).toISOString()
    order.timeline.push({
      status: 'payment_reminder_prepared',
      label: 'Payment reminder prepared',
      detail: `Polite reminder for ${order.retailerName} · ${order.reference}. No external message was sent.`,
      at: order.payment.lastReminderAt,
      actor: 'supplier',
      supplierSlug: slug,
    })
  }

  if (hasPaidAmount) order.payment.paidAmount = input.paidAmount
  if (hasCreditLimit) {
    order.payment.creditLimit = input.creditLimit
    supplierBySlug(slug).creditLimits[currentRetailerCreditKey(slug)] = input.creditLimit
  }
  if (hasDueDate) order.payment.dueDate = input.dueDate
  if (hasUpiId) {
    order.payment.upiId = input.upiId.trim()
    supplierBySlug(slug).upiId = input.upiId.trim()
  }
  order.payment.updatedAt = new Date().toISOString()
  return { data: publicOrder() }
}

export function createDemoShortage(input) {
  const supplierSlug = order.chosenSupplierSlug
  if (!supplierSlug || !['approved', 'confirmed', 'packed'].includes(order.status)) {
    return { error: 'Shortages can be reported after approval and before dispatch.', status: 409 }
  }
  const { itemIndex, availableQuantity, substitute, note = '' } = input
  const item = order.items[itemIndex]
  if (!Number.isInteger(itemIndex) || !item || !Number.isInteger(availableQuantity) ||
    availableQuantity < 0 || availableQuantity >= item.quantity) {
    return { error: 'Choose an order line and enter an available quantity below the ordered quantity.', status: 400 }
  }
  if (typeof note !== 'string' || note.length > 240) return { error: 'Shortage notes must be under 240 characters.', status: 400 }
  let substituteItem = null
  if (substitute !== undefined && substitute !== null) {
    if (typeof substitute !== 'object' ||
      ['brand', 'product', 'pack', 'unit'].some(key => typeof substitute[key] !== 'string' || !substitute[key].trim() || substitute[key].trim().length > 160) ||
      !Number.isFinite(substitute.unitPrice) || substitute.unitPrice < 0 || substitute.unitPrice > 10000000) {
      return { error: 'A substitute needs a brand, product, pack, unit, and non-negative unit price.', status: 400 }
    }
    substituteItem = {
      brand: substitute.brand.trim(),
      product: substitute.product.trim(),
      pack: substitute.pack.trim(),
      unit: substitute.unit.trim(),
      unitPrice: substitute.unitPrice,
    }
  }
  const shortage = {
    id: `shortage-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemIndex,
    originalItem: structuredClone(item),
    availableQuantity,
    substitute: substituteItem,
    note: note.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  order.shortages.push(shortage)
  addAuditEvent('shortage_reported', 'order', order.id, { reference: order.reference, product: `${item.brand} ${item.product}` })
  order.timeline.push({ status: 'shortage_pending', label: 'Retailer decision needed for a shortage', detail: `${item.product}: ${availableQuantity} of ${item.quantity} ${item.unit} available${substituteItem ? ` · substitute offered: ${substituteItem.product}` : ''}`, at: shortage.createdAt, actor: 'supplier', supplierSlug })
  addNotification('retailer', 'shortage_pending', 'Supplier reported a shortage', `${supplierBySlug(supplierSlug).name} needs your decision for ${item.product}.`)
  return { data: { order: publicOrder(), shortage: structuredClone(shortage) } }
}

export function respondDemoShortage(shortageId, approved) {
  if (typeof approved !== 'boolean') return { error: 'Choose whether to approve this substitute.', status: 400 }
  const shortage = order.shortages.find(item => item.id === shortageId)
  if (!shortage) return { error: 'Substitution request not found.', status: 404 }
  if (shortage.status !== 'pending') return { error: 'This substitution request has already been answered.', status: 409 }
  if (approved && !shortage.substitute) return { error: 'This shortage has no substitute to approve.', status: 409 }
  shortage.status = approved ? 'approved' : 'rejected'
  shortage.respondedAt = new Date().toISOString()
  addAuditEvent(approved ? 'substitute_approved' : 'substitute_declined', 'order', order.id, {
    reference: order.reference,
    product: `${shortage.originalItem.brand} ${shortage.originalItem.product}`,
  })
  if (approved) {
    order.items[shortage.itemIndex] = {
      ...order.items[shortage.itemIndex],
      ...shortage.substitute,
    }
    const quote = quotes.find(item => item.supplierSlug === order.chosenSupplierSlug)
    if (quote) quote.prices[shortage.itemIndex] = shortage.substitute.unitPrice
    refreshInvoiceMatching()
    addAuditEvent('order_line_substituted', 'order', order.id, {
      reference: order.reference,
      from: `${shortage.originalItem.brand} ${shortage.originalItem.product}`,
      to: `${shortage.substitute.brand} ${shortage.substitute.product}`,
    })
  }
  const label = approved ? 'Retailer approved substitute' : 'Retailer declined substitute'
  order.timeline.push({ status: `shortage_${shortage.status}`, label, detail: `${shortage.originalItem.product}${approved ? ` replaced with ${shortage.substitute.product}` : ''}`, at: shortage.respondedAt, actor: 'retailer', supplierSlug: order.chosenSupplierSlug })
  addNotification('supplier', `shortage_${shortage.status}`, label, `${order.retailerName} ${approved ? 'approved' : 'declined'} the proposed substitute for ${shortage.originalItem.product}.`)
  return { data: publicOrder() }
}

export function updateDemoCatalogue(productId, input) {
  const product = catalogue.find(item => item.id === productId)
  if (!product) return { error: 'Catalogue item not found.', status: 404 }
  if (input.stock !== undefined && (!Number.isInteger(input.stock) || input.stock < 0 || input.stock > 1000000)) return { error: 'Stock must be a non-negative whole number.', status: 400 }
  if (input.price !== undefined && (!Number.isFinite(input.price) || input.price < 0 || input.price > 10000000)) return { error: 'Price must be a non-negative amount.', status: 400 }
  if (input.stockStatus !== undefined && !['in_stock', 'low_stock', 'out_of_stock'].includes(input.stockStatus)) return { error: 'Select a supported stock status.', status: 400 }
  if (input.pack !== undefined && (typeof input.pack !== 'string' || !input.pack.trim() || input.pack.length > 120)) return { error: 'Pack details are required and must be under 120 characters.', status: 400 }
  if (input.unitsPerCase !== undefined && (!Number.isInteger(input.unitsPerCase) || input.unitsPerCase < 1 || input.unitsPerCase > 1000000)) return { error: 'Units per case must be a positive whole number.', status: 400 }
  for (const key of ['brand', 'product', 'unit', 'category', 'barcode', 'hsn']) {
    const maxLength = key === 'product' ? 160 : key === 'barcode' ? 32 : key === 'hsn' ? 16 : key === 'category' ? 60 : key === 'unit' ? 32 : 100
    if (input[key] !== undefined && (typeof input[key] !== 'string' || !input[key].trim() || input[key].trim().length > maxLength)) {
      return { error: `${key} must be a non-empty value under ${maxLength} characters.`, status: 400 }
    }
  }
  const oldPrice = product.price
  if (input.price !== undefined && input.price !== product.price) {
    product.priceHistory.push({ price: input.price, effectiveAt: new Date().toISOString(), source: 'manual' })
  }
  if (input.stock !== undefined) product.stock = input.stock
  if (input.price !== undefined) product.price = input.price
  if (input.pack !== undefined) product.pack = input.pack.trim()
  for (const key of ['brand', 'product', 'unit', 'category', 'barcode', 'hsn']) {
    if (input[key] !== undefined) product[key] = input[key].trim()
  }
  if (input.unitsPerCase !== undefined) product.unitsPerCase = input.unitsPerCase
  if (input.stockStatus !== undefined) {
    product.stockStatus = input.stockStatus
  } else if (input.stock !== undefined) {
    product.stockStatus = product.stock === 0 ? 'out_of_stock' : product.stock < 35 ? 'low_stock' : 'in_stock'
  }
  product.inStock = product.stockStatus !== 'out_of_stock'
  if (input.price !== undefined && input.price !== oldPrice) {
    addAuditEvent('catalogue_price_changed', 'product', product.id, { product: `${product.brand} ${product.product}`, oldPrice, newPrice: product.price })
  }
  return { data: structuredClone(product) }
}

export function updateDemoCatalogueStockStatus(productId, input) {
  const product = catalogue.find(item => item.id === productId)
  if (!product) return { error: 'Catalogue item not found.', status: 404 }
  if (!['in_stock', 'low_stock', 'out_of_stock'].includes(input.status)) {
    return { error: 'Select in stock, low stock, or out of stock.', status: 400 }
  }
  if (input.status === 'in_stock' && product.stock === 0) {
    return { error: 'Enter an available stock quantity before marking this product in stock.', status: 400 }
  }
  product.stockStatus = input.status
  product.inStock = input.status !== 'out_of_stock'
  if (input.status === 'out_of_stock') product.stock = 0
  return { data: structuredClone(product) }
}

export function bulkUpdateDemoCataloguePrices(input) {
  if (!Number.isFinite(input.percentage) || input.percentage < -90 || input.percentage > 500) {
    return { error: 'Price adjustment must be between -90% and +500%.', status: 400 }
  }
  if (!['all', 'brand', 'category'].includes(input.scope) ||
    (input.scope !== 'all' && (typeof input.value !== 'string' || !input.value.trim()))) {
    return { error: 'Choose all products, a brand, or a category.', status: 400 }
  }
  const matching = catalogue.filter(product => input.scope === 'all' ||
    product[input.scope].toLowerCase() === input.value.trim().toLowerCase())
  if (!matching.length) return { error: 'No catalogue products matched that selection.', status: 404 }
  const effectiveDate = input.effectiveDate || new Date().toISOString().slice(0, 10)
  if (!isValidCalendarDate(effectiveDate)) {
    return { error: 'Enter a valid effective date.', status: 400 }
  }
  const scheduled = effectiveDate > new Date().toISOString().slice(0, 10)
  const changes = matching.map(product => ({
    product,
    oldPrice: product.price,
    price: Math.round(product.price * (1 + input.percentage / 100) * 100) / 100,
  }))
  if (changes.some(change => change.price > 10000000)) return { error: 'Price adjustment exceeds the supported maximum.', status: 400 }
  const changed = []
  for (const { product, oldPrice, price } of changes) {
    if (scheduled) {
      product.pendingPriceChanges = product.pendingPriceChanges.filter(change => change.effectiveDate !== effectiveDate)
      product.pendingPriceChanges.push({ price, effectiveDate })
    } else if (price !== product.price) {
      product.price = price
      product.priceHistory.push({ price, effectiveAt: new Date().toISOString(), source: 'bulk' })
    }
    changed.push(product.id)
    if (price !== oldPrice) {
      addAuditEvent(scheduled ? 'catalogue_price_scheduled' : 'catalogue_price_changed', 'product', product.id, {
        product: `${product.brand} ${product.product}`,
        oldPrice,
        newPrice: price,
        effectiveDate,
        source: 'bulk',
      })
    }
  }
  return { data: { products: catalogueCopy(), updated: changed.length, scheduled, effectiveDate } }
}

export function createDemoCatalogueScheme(input) {
  const name = input.name
  const productIds = input.productIds
  const type = input.type
  const validTypes = ['buy_x_get_y', 'slab_discount', 'case_discount']
  const startDate = input.startDate
  const endDate = input.endDate
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
    !Array.isArray(productIds) || !productIds.length || productIds.some(id => !catalogue.some(product => product.id === id)) ||
    !validTypes.includes(type) ||
    !isValidCalendarDate(startDate) || !isValidCalendarDate(endDate) || endDate < startDate) {
    return { error: 'Provide a name, products, supported scheme type, and valid start/end dates.', status: 400 }
  }
  const quantity = input.quantity
  const reward = input.reward
  const discount = input.discount
  if (type === 'buy_x_get_y' && (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000 || !Number.isInteger(reward) || reward < 1 || reward > 1000000)) {
    return { error: 'Buy X Get Y needs positive whole-number quantities.', status: 400 }
  }
  if (type !== 'buy_x_get_y' && (!Number.isFinite(discount) || discount <= 0 || discount > 100)) {
    return { error: 'Enter a discount greater than 0% and no more than 100%.', status: 400 }
  }
  const scheme = {
    id: `scheme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    productIds: [...new Set(productIds)],
    type,
    quantity: type === 'buy_x_get_y' ? quantity : undefined,
    reward: type === 'buy_x_get_y' ? reward : undefined,
    discount: type === 'buy_x_get_y' ? undefined : discount,
    startDate,
    endDate,
  }
  schemes.push(scheme)
  for (const product of catalogue) if (scheme.productIds.includes(product.id)) product.schemes.push(scheme.id)
  return { data: { scheme: structuredClone(scheme), schemes: structuredClone(schemes) } }
}

export function deleteDemoCatalogueScheme(schemeId) {
  const index = schemes.findIndex(scheme => scheme.id === schemeId)
  if (index < 0) return { error: 'Scheme not found.', status: 404 }
  schemes.splice(index, 1)
  for (const product of catalogue) product.schemes = product.schemes.filter(id => id !== schemeId)
  for (const supplier of suppliers) {
    for (const tier of Object.values(supplier.pricingControl.tiers)) {
      tier.schemeIds = tier.schemeIds.filter(id => id !== schemeId)
    }
  }
  return { data: { schemes: structuredClone(schemes) } }
}

export function importDemoCatalogue(input) {
  if (!Array.isArray(input.products) || input.products.length < 1 || input.products.length > 250) {
    return { error: 'Import between 1 and 250 catalogue products.', status: 400 }
  }

  const normalizedProducts = []
  const seenProducts = new Set()
  for (const [index, product] of input.products.entries()) {
    if (!product || typeof product !== 'object' ||
      typeof product.brand !== 'string' || !product.brand.trim() || product.brand.trim().length > 100 ||
      typeof product.product !== 'string' || !product.product.trim() || product.product.trim().length > 160 ||
      typeof product.pack !== 'string' || !product.pack.trim() || product.pack.trim().length > 120 ||
      typeof product.unit !== 'string' || !product.unit.trim() || product.unit.trim().length > 32 ||
      !Number.isInteger(product.stock) || product.stock < 0 || product.stock > 1000000 ||
      !Number.isFinite(product.price) || product.price < 0 || product.price > 10000000 ||
      (product.unitsPerCase !== undefined && (!Number.isInteger(product.unitsPerCase) || product.unitsPerCase < 1 || product.unitsPerCase > 1000000)) ||
      ['category', 'barcode', 'hsn'].some(key => product[key] !== undefined && (typeof product[key] !== 'string' || product[key].length > (key === 'category' ? 60 : key === 'hsn' ? 16 : 32))) ||
      (product.stockStatus !== undefined && !['in_stock', 'low_stock', 'out_of_stock'].includes(product.stockStatus))) {
      return { error: `Catalogue product at row ${index + 1} has invalid details.`, status: 400 }
    }

    const normalized = {
      brand: product.brand.trim(),
      product: product.product.trim(),
      pack: product.pack.trim(),
      unit: product.unit.trim(),
      stock: product.stock,
      price: product.price,
      category: product.category?.trim() || 'Uncategorized',
      unitsPerCase: product.unitsPerCase || 1,
      barcode: product.barcode?.trim() || '',
      hsn: product.hsn?.trim() || '',
      stockStatus: product.stockStatus || (product.stock === 0 ? 'out_of_stock' : product.stock < 35 ? 'low_stock' : 'in_stock'),
    }
    const uniqueKey = `${normalized.brand}|${normalized.product}|${normalized.pack}`.toLowerCase()
    if (seenProducts.has(uniqueKey)) return { error: `Duplicate catalogue product at row ${index + 1}.`, status: 400 }
    seenProducts.add(uniqueKey)
    normalizedProducts.push(normalized)
  }

  for (const product of normalizedProducts) {
    const existing = catalogue.find(item =>
      `${item.brand}|${item.product}|${item.pack}`.toLowerCase() ===
      `${product.brand}|${product.product}|${product.pack}`.toLowerCase(),
    )
    if (existing) {
      if (existing.price !== product.price) {
        const oldPrice = existing.price
        existing.priceHistory.push({ price: product.price, effectiveAt: new Date().toISOString(), source: 'import' })
        addAuditEvent('catalogue_price_changed', 'product', existing.id, {
          product: `${existing.brand} ${existing.product}`,
          oldPrice,
          newPrice: product.price,
          source: 'import',
        })
      }
      existing.stock = product.stock
      existing.price = product.price
      existing.unit = product.unit
      existing.category = product.category
      existing.unitsPerCase = product.unitsPerCase
      existing.barcode = product.barcode
      existing.hsn = product.hsn
      existing.stockStatus = product.stockStatus
      existing.inStock = product.stockStatus !== 'out_of_stock'
      continue
    }

    const baseId = `${product.brand}-${product.product}-${product.pack}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100) || 'catalogue-product'
    let id = baseId
    let suffix = 2
    while (catalogue.some(item => item.id === id)) {
      id = `${baseId}-${suffix}`
      suffix += 1
    }
    catalogue.push({
      id,
      ...product,
      inStock: product.stockStatus !== 'out_of_stock',
      priceHistory: [{ price: product.price, effectiveAt: new Date().toISOString(), source: 'import' }],
      pendingPriceChanges: [],
      schemes: [],
    })
    addAuditEvent('catalogue_product_imported', 'product', id, {
      product: `${product.brand} ${product.product}`,
      oldPrice: null,
      newPrice: product.price,
      source: 'import',
    })
    for (const supplier of suppliers) {
      for (const tier of Object.values(supplier.pricingControl.tiers)) tier.visibleProductIds.push(id)
    }
  }

  return { data: { products: catalogueCopy(), imported: normalizedProducts.length } }
}

export function updateDemoSupplier(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  for (const field of ['phone', 'whatsappPhone']) {
    if (input[field] !== undefined && (typeof input[field] !== 'string' || input[field].length > 32 || (input[field] && !/^\+?[0-9 ()-]{7,32}$/.test(input[field])))) {
      return { error: `${field === 'phone' ? 'Phone' : 'WhatsApp'} number must be 7–32 digits with optional +, spaces, parentheses, or hyphens.`, status: 400 }
    }
  }
  if (input.phone !== undefined) supplier.phone = input.phone.trim()
  if (input.whatsappPhone !== undefined) supplier.whatsappPhone = input.whatsappPhone.trim()
  return { data: publicSupplier(supplier) }
}

export function updateDemoSupplierPricing(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  const tierNames = ['A', 'B', 'C']
  const paymentTerms = ['advance', 'net7', 'net15']
  const pricing = input.pricingControl
  const retailerIds = new Set(supplier.retailers.map(retailer => retailer.id))
  const productIds = new Set(catalogue.map(product => product.id))
  const schemeIds = new Set(schemes.map(scheme => scheme.id))
  const validIds = (values, allowed, maxItems) => Array.isArray(values) &&
    values.length <= maxItems &&
    values.every(value => typeof value === 'string' && allowed.has(value)) &&
    new Set(values).size === values.length
  if (!pricing || typeof pricing !== 'object' ||
    !pricing.tiers || typeof pricing.tiers !== 'object' ||
    tierNames.some(tier => {
      const settings = pricing.tiers[tier]
      return !settings || !Number.isFinite(settings.priceAdjustmentPercent) ||
        settings.priceAdjustmentPercent < -90 || settings.priceAdjustmentPercent > 500 ||
        !paymentTerms.includes(settings.paymentTerms) ||
        !validIds(settings.schemeIds, schemeIds, 20) ||
        !validIds(settings.visibleProductIds, productIds, catalogue.length)
    }) ||
    !pricing.retailerRules || typeof pricing.retailerRules !== 'object' ||
    Object.keys(pricing.retailerRules).some(id => !retailerIds.has(id)) ||
    Object.values(pricing.retailerRules).some(rule =>
      !rule || !tierNames.includes(rule.tier) ||
      !['inherit', ...paymentTerms].includes(rule.paymentTerms) ||
      !Number.isFinite(rule.minimumOrderValue) || rule.minimumOrderValue < 0 || rule.minimumOrderValue > 100000000
    ) ||
    !pricing.productMinimums || typeof pricing.productMinimums !== 'object' ||
    Object.entries(pricing.productMinimums).some(([id, quantity]) =>
      !productIds.has(id) || !Number.isInteger(quantity) || quantity < 0 || quantity > 1000000
    ) ||
    !pricing.quoteControls || typeof pricing.quoteControls !== 'object' ||
    !validIds(pricing.quoteControls.trustedRetailerIds, retailerIds, supplier.retailers.length) ||
    !validIds(pricing.quoteControls.standardProductIds, productIds, catalogue.length) ||
    typeof pricing.quoteControls.autoQuoteEnabled !== 'boolean' ||
    typeof pricing.quoteControls.requireApproval !== 'boolean' ||
    !pricing.quoteControls.floorPrices || typeof pricing.quoteControls.floorPrices !== 'object' ||
    Object.entries(pricing.quoteControls.floorPrices).some(([id, price]) =>
      !productIds.has(id) || !Number.isFinite(price) || price < 0 || price > 10000000
    )) {
    return { error: 'Check tier prices, visibility, schemes, retailer terms, and product minimums.', status: 400 }
  }

  const freight = pricing.freight
  if (!freight || !['free_above', 'flat', 'per_pincode'].includes(freight.type) ||
    !Number.isFinite(freight.freeAbove) || freight.freeAbove < 0 || freight.freeAbove > 100000000 ||
    !Number.isFinite(freight.flatFee) || freight.flatFee < 0 || freight.flatFee > 10000000 ||
    !freight.pincodeCharges || typeof freight.pincodeCharges !== 'object' ||
    Object.keys(freight.pincodeCharges).length > 100 ||
    Object.entries(freight.pincodeCharges).some(([pincode, charge]) =>
      !/^\d{6}$/.test(pincode) || !Number.isFinite(charge) || charge < 0 || charge > 10000000
    )) {
    return { error: 'Enter valid freight settings and six-digit pincode charges.', status: 400 }
  }

  supplier.pricingControl = structuredClone({
    tiers: Object.fromEntries(tierNames.map(tier => [tier, {
      priceAdjustmentPercent: pricing.tiers[tier].priceAdjustmentPercent,
      schemeIds: [...pricing.tiers[tier].schemeIds],
      paymentTerms: pricing.tiers[tier].paymentTerms,
      visibleProductIds: [...pricing.tiers[tier].visibleProductIds],
    }])),
    retailerRules: Object.fromEntries(Object.entries(pricing.retailerRules).map(([id, rule]) => [id, {
      tier: rule.tier,
      paymentTerms: rule.paymentTerms,
      minimumOrderValue: rule.minimumOrderValue,
    }])),
    productMinimums: { ...pricing.productMinimums },
    quoteControls: {
      trustedRetailerIds: [...pricing.quoteControls.trustedRetailerIds],
      standardProductIds: [...pricing.quoteControls.standardProductIds],
      autoQuoteEnabled: pricing.quoteControls.autoQuoteEnabled,
      requireApproval: pricing.quoteControls.requireApproval,
      floorPrices: { ...pricing.quoteControls.floorPrices },
    },
    freight: {
      type: freight.type,
      freeAbove: freight.freeAbove,
      flatFee: freight.flatFee,
      pincodeCharges: { ...freight.pincodeCharges },
    },
  })
  return { data: { pricingControl: structuredClone(supplier.pricingControl) } }
}

export function updateDemoSupplierProfile(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  const profile = input.profile
  const allowedDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const validStringList = (value, maxItems, maxLength) => Array.isArray(value) &&
    value.length <= maxItems &&
    value.every(item => typeof item === 'string' && item.trim() && item.trim().length <= maxLength)
  if (!profile || typeof profile !== 'object' ||
    typeof profile.shopName !== 'string' || !profile.shopName.trim() || profile.shopName.trim().length > 120 ||
    typeof profile.gstin !== 'string' || (profile.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(profile.gstin.trim().toUpperCase())) ||
    typeof profile.address !== 'string' || !profile.address.trim() || profile.address.trim().length > 400 ||
    !validStringList(profile.categories, 20, 60) || !validStringList(profile.brands, 50, 80) ||
    !validStringList(profile.pincodes, 100, 6) || profile.pincodes.some(pincode => !/^\d{6}$/.test(pincode)) ||
    !validStringList(profile.deliveryDays, 7, 3) || profile.deliveryDays.some(day => !allowedDays.includes(day)) ||
    typeof profile.cutoffTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.cutoffTime) ||
    !Array.isArray(profile.photos) || profile.photos.length > 3 ||
    profile.photos.some(photo => typeof photo !== 'string' || photo.length > 60000 ||
      !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)) ||
    profile.photos.reduce((total, photo) => total + photo.length, 0) > 160000) {
    return { error: 'Provide a complete business profile with valid GSTIN format, service details, and up to 3 small photos.', status: 400 }
  }

  supplier.profile = {
    shopName: profile.shopName.trim(),
    gstin: profile.gstin.trim().toUpperCase(),
    address: profile.address.trim(),
    photos: [...profile.photos],
    categories: profile.categories.map(item => item.trim()),
    brands: profile.brands.map(item => item.trim()),
    pincodes: [...new Set(profile.pincodes)],
    deliveryDays: [...new Set(profile.deliveryDays)],
    cutoffTime: profile.cutoffTime,
  }
  supplier.name = supplier.profile.shopName
  return { data: publicSupplier(supplier) }
}

export function addDemoSupplierStaff(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  const roles = ['owner', 'sales', 'dispatch', 'accounts']
  if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100 ||
    typeof input.phone !== 'string' || !/^\+?[0-9 ()-]{7,32}$/.test(input.phone.trim()) ||
    !roles.includes(input.role)) {
    return { error: 'Provide a name, valid phone number, and supported staff role.', status: 400 }
  }
  const normalizePhone = phone => {
    let digits = phone.replace(/\D/g, '')
    if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2)
    return digits
  }
  const phoneDigits = normalizePhone(input.phone)
  if (supplier.staff.some(member => member.phone && normalizePhone(member.phone) === phoneDigits)) {
    return { error: 'That phone number is already on this supplier team.', status: 409 }
  }
  supplier.staff.push({
    id: `${supplier.slug}-staff-${Date.now()}-${supplier.staff.length}`,
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: input.role,
  })
  return { data: structuredClone(supplier.staff) }
}

export function removeDemoSupplierStaff(slug, staffId) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  const staffIndex = supplier.staff.findIndex(member => member.id === staffId)
  if (staffIndex < 0) return { error: 'Staff member not found.', status: 404 }
  if (supplier.staff[staffIndex].role === 'owner') return { error: 'The supplier owner cannot be removed.', status: 400 }
  supplier.staff.splice(staffIndex, 1)
  return { data: structuredClone(supplier.staff) }
}

export function importDemoRetailers(slug, input) {
  const supplier = supplierBySlug(slug)
  if (!supplier) return { error: 'Supplier not found.', status: 404 }
  if (!Array.isArray(input.phones) || input.phones.length < 1 || input.phones.length > 250 ||
    input.phones.some(phone => typeof phone !== 'string' || phone.length > 32)) {
    return { error: 'Import between 1 and 250 retailer phone numbers.', status: 400 }
  }

  const normalizedPhones = []
  for (const [index, phone] of input.phones.entries()) {
    let digits = phone.replace(/\D/g, '')
    if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2)
    if (!/^[6-9]\d{9}$/.test(digits)) return { error: `Retailer phone at row ${index + 1} must be a valid 10-digit Indian mobile number.`, status: 400 }
    normalizedPhones.push(`+91${digits}`)
  }

  const existing = new Set(supplier.retailers.map(retailer => retailer.phone))
  let imported = 0
  for (const phone of new Set(normalizedPhones)) {
    if (existing.has(phone)) continue
    const retailer = { id: `${supplier.slug}-retailer-${Date.now()}-${supplier.retailers.length}`, phone, importedAt: new Date().toISOString() }
    supplier.retailers.push(retailer)
    supplier.pricingControl.retailerRules[retailer.id] = { tier: 'B', paymentTerms: 'inherit', minimumOrderValue: 0 }
    existing.add(phone)
    imported += 1
  }
  return { data: { retailers: structuredClone(supplier.retailers), imported, skipped: normalizedPhones.length - imported } }
}

export function listDemoNotifications(recipient) {
  return [...orderContexts.keys()]
    .flatMap(orderId => withDemoOrderContext(orderId, () => {
      evaluateAutomatedFollowups()
      return notifications.filter(item => item.recipient === recipient).map(item => ({ ...item }))
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export function markDemoNotificationsRead(recipient) {
  for (const orderId of orderContexts.keys()) {
    withDemoOrderContext(orderId, () => {
      for (const item of notifications) if (item.recipient === recipient) item.read = true
    })
  }
  return { data: listDemoNotifications(recipient) }
}
