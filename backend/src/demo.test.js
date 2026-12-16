import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

process.env.NODE_ENV = 'test'
const { default: app } = await import('./app.js')

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api/demo`
})

after(async () => {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
})

async function request(path, method = 'GET', body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}

async function createOrder(supplierSlugs = ['sharma'], deliveryAddress = {}) {
  return request('/rfqs', 'POST', {
    retailerName: 'Test Retailer',
    message: 'A test purchase order',
    supplierSlugs,
    deliveryAddress,
    items: [{ brand: 'Test', product: 'Product', pack: '1 unit', quantity: 1, unit: 'piece', uncertain: false }],
  })
}

async function importProduct(overrides = {}) {
  const result = await request('/catalogue/import', 'POST', {
    products: [{
      brand: 'Parle',
      product: 'Parle-G Gold',
      pack: '1 kg · 10 packets',
      unit: 'carton',
      stock: 10,
      price: 420,
      ...overrides,
    }],
  })
  return result.body.data.products[0]
}

test('retailer and supplier demo share quotes, approval, progress, notifications, catalogue, and contacts', async () => {
  const deliveryDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const quoteExpiry = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  const initial = await request('/bootstrap')
  assert.equal(initial.status, 200)
  assert.equal(initial.body.data.order.id, 'demo-001')
  assert.equal(initial.body.data.order.quotes.length, 0)

  const created = await request('/rfqs', 'POST', {
    retailerName: 'Rajesh Kirana Stores',
    message: '10 cartons Parle-G 1 kg, 5 cartons Maggi 70 g',
    supplierSlugs: ['sharma', 'kalbadevi'],
    items: [
      { brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 10, unit: 'carton', uncertain: false },
      { brand: 'Maggi', product: 'Masala Noodles', pack: '70 g · 96 packets', quantity: 5, unit: 'carton', uncertain: false },
    ],
  })

  assert.equal(created.status, 200)
  assert.equal(created.body.data.status, 'requested')
  assert.equal(created.body.data.quotes.length, 0)
  assert.equal(created.body.data.items.length, 2)

  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420, 1080],
    moq: ['1 carton', '1 carton'],
    freight: 250,
    gst: 100,
    discount: 0,
    deliveryLabel: 'Tomorrow, 3 Nov',
    deliveryDate,
    paymentTerms: '7 days credit',
    validUntil: quoteExpiry,
  })
  assert.equal(quote.status, 200)
  assert.equal(quote.body.data.order.status, 'requested')
  assert.equal(quote.body.data.quote.total, 9950)

  const secondQuote = await request('/rfqs/demo-001/quotes/kalbadevi', 'POST', {
    prices: [405, 1050],
    moq: ['2 cartons', '1 carton'],
    freight: 0,
    gst: 100,
    discount: 0,
    deliveryLabel: 'Tue, 4 Nov',
    deliveryDate,
    paymentTerms: 'Payment on delivery',
    validUntil: quoteExpiry,
  })
  assert.equal(secondQuote.body.data.order.status, 'quotes_ready')

  const retailerNotices = await request('/notifications/retailer')
  assert.equal(retailerNotices.body.data[0].type, 'quote_received')
  assert.equal(retailerNotices.body.data[0].read, false)

  const importedProduct = await importProduct()
  const catalogue = await request(`/catalogue/${importedProduct.id}`, 'PATCH', { stock: 75, price: 425 })
  assert.equal(catalogue.body.data.stock, 75)
  assert.equal(catalogue.body.data.price, 425)
  assert.equal(catalogue.body.data.inStock, true)

  const contact = await request('/suppliers/sharma', 'PATCH', { phone: '', whatsappPhone: '' })
  assert.equal(contact.body.data.slug, 'sharma')
  assert.equal(contact.body.data.phone, '')
  const invalidContact = await request('/suppliers/sharma', 'PATCH', { phone: 'not-a-phone-number' })
  assert.equal(invalidContact.status, 400)

  const approval = await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })
  assert.equal(approval.body.data.status, 'approved')
  assert.equal(approval.body.data.chosenSupplier.slug, 'sharma')
  assert.equal((await request('/notifications/supplier')).body.data[0].type, 'order_approved')

  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'preparing' })).body.data.status, 'preparing')
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'ready_for_pickup' })).body.data.status, 'ready_for_pickup')
  const received = await request('/rfqs/demo-001/status', 'PATCH', { status: 'received' })
  assert.equal(received.body.data.status, 'received')
  assert.equal(received.body.data.timeline.at(-1).label, 'Retailer confirmed receipt')

  const marked = await request('/notifications/retailer/read', 'POST', {})
  assert.equal(marked.body.data.every(item => item.read), true)

  const reset = await request('/reset', 'POST', {})
  assert.equal(reset.body.data.order.status, 'draft')
  assert.equal(reset.body.data.order.quotes.length, 0)
  assert.equal(reset.body.data.notifications.length, 0)
})

test('retailer onboarding validates shop details and connects only known suppliers or valid invites', async () => {
  await request('/reset', 'POST', {})
  const invalid = await request('/retailer/profile', 'POST', {
    phone: '+91 98765 43210',
    shopName: 'Raj Kirana',
    address: 'Mumbai',
    pincode: '40001',
    categories: ['Packaged foods'],
  })
  assert.equal(invalid.status, 400)

  const profile = await request('/retailer/profile', 'POST', {
    phone: '+91 98765 43210',
    shopName: 'Raj Kirana',
    address: '12 Market Road, Mumbai',
    pincode: '400001',
    gstin: '',
    categories: ['Packaged foods', 'Biscuits & snacks'],
    photo: '',
  })
  assert.equal(profile.status, 200)
  assert.equal(profile.body.data.shopName, 'Raj Kirana')

  const bootstrap = await request('/bootstrap')
  assert.equal(bootstrap.body.data.retailerProfile.pincode, '400001')
  assert.equal('phone' in bootstrap.body.data.retailerProfile, false)
  assert.equal('photo' in bootstrap.body.data.retailerProfile, false)

  await request('/suppliers/sharma', 'PATCH', { phone: '+91 91234 56789' })
  const connected = await request('/retailer/suppliers/connect', 'POST', {
    phones: ['+91 91234 56789', '+91 99876 54321'],
  })
  assert.equal(connected.status, 200)
  assert.deepEqual(connected.body.data.suppliers.map(supplier => supplier.slug), ['sharma'])
  assert.deepEqual(connected.body.data.unmatchedPhones, ['+919987654321'])
  assert.equal((await request('/bootstrap')).body.data.suppliers[0].retailers[0].shopName, 'Raj Kirana')

  const invited = await request('/retailer/suppliers/connect', 'POST', {
    phones: [],
    invitedSupplierSlug: 'kalbadevi',
  })
  assert.equal(invited.status, 200)
  assert.deepEqual(invited.body.data.retailerProfile.supplierSlugs, ['sharma', 'kalbadevi'])
  assert.equal((await request('/reset', 'POST', {})).body.data.retailerProfile, null)
})

test('retailer supplier book stores preferences and notes, ranks suppliers, and exposes only shared prices', async () => {
  await request('/reset', 'POST', {})
  const product = await importProduct()
  const known = await request('/retailer/suppliers', 'POST', {
    supplierSlug: 'sharma',
    notes: 'Monday delivery preferred',
    preferred: true,
    priority: 1,
  })
  assert.equal(known.status, 200)
  assert.equal(known.body.data.supplier.name, 'Sharma Traders')
  assert.equal(known.body.data.sharedPriceList.length, 1)
  assert.equal(known.body.data.sharedPriceList[0].id, product.id)
  assert.equal(known.body.data.scorecard.responseMinutes, null)

  const manual = await request('/retailer/suppliers', 'POST', {
    name: 'Local Wholesale Co',
    phone: '+91 98765 43210',
    notes: 'Ask for the weekly list',
    preferred: false,
    priority: 2,
  })
  assert.equal(manual.status, 200)
  assert.equal(manual.body.data.supplier, null)
  assert.equal(manual.body.data.sharedPriceList, null)
  assert.equal(manual.body.data.phone, '+919876543210')

  const duplicate = await request('/retailer/suppliers', 'POST', {
    name: 'Duplicate',
    phone: '98765 43210',
    preferred: false,
    priority: 3,
  })
  assert.equal(duplicate.status, 409)

  const updated = await request(`/retailer/suppliers/${encodeURIComponent(manual.body.data.id)}`, 'PATCH', {
    notes: 'Call before ordering',
    preferred: true,
    priority: 1,
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.data.notes, 'Call before ordering')
  assert.equal(updated.body.data.preferred, true)
  const book = (await request('/bootstrap')).body.data.retailerSuppliers
  assert.equal(book[0].id, manual.body.data.id)
  assert.equal(book[0].priority, 1)
  assert.equal(book[1].priority, 2)

  const invalidNotes = await request(`/retailer/suppliers/${encodeURIComponent(manual.body.data.id)}`, 'PATCH', {
    notes: 'x'.repeat(501),
  })
  assert.equal(invalidNotes.status, 400)
  assert.deepEqual((await request('/reset', 'POST', {})).body.data.retailerSuppliers, [])
})

test('branches and warehouses can be assigned to RFQs and changes appear in the audit export', async () => {
  await request('/reset', 'POST', {})
  const initial = await request('/bootstrap')
  assert.deepEqual(initial.body.data.branches, [])
  assert.deepEqual(initial.body.data.auditTrail, [])

  const branchResponse = await request('/branches', 'POST', {
    name: 'Andheri shop',
    address: 'Link Road',
    pincode: '400053',
  })
  assert.equal(branchResponse.status, 200)
  const branch = branchResponse.body.data.branch
  const warehouseResponse = await request(`/branches/${branch.id}/warehouses`, 'POST', {
    name: 'Rear storage',
    address: 'Ground floor',
  })
  assert.equal(warehouseResponse.status, 200)
  const warehouse = warehouseResponse.body.data.warehouse

  const invalidLocation = await request('/branches', 'POST', { name: 'Invalid', address: '', pincode: '123' })
  assert.equal(invalidLocation.status, 400)
  const invalidWarehouse = await request(`/branches/${branch.id}/warehouses`, 'POST', { name: 'Rear storage', address: 'Ground floor' })
  assert.equal(invalidWarehouse.status, 409)

  const order = await request('/rfqs', 'POST', {
    retailerName: 'Location Test Store',
    message: 'One test item',
    supplierSlugs: ['sharma'],
    branchId: branch.id,
    warehouseId: warehouse.id,
    items: [{ brand: 'Test', product: 'Product', pack: '1 unit', quantity: 1, unit: 'piece' }],
  })
  assert.equal(order.status, 200)
  assert.equal(order.body.data.branchName, branch.name)
  assert.equal(order.body.data.warehouseName, warehouse.name)

  const product = await importProduct()
  await request(`/catalogue/${product.id}`, 'PATCH', { price: 430 })
  const offlineCatalogue = await request('/catalogue/offline')
  assert.equal(offlineCatalogue.body.data.products[0].price, 430)
  assert.equal('priceHistory' in offlineCatalogue.body.data.products[0], false)

  const audit = await request('/audit')
  const actions = audit.body.data.map(event => event.action)
  assert.ok(actions.includes('branch_created'))
  assert.ok(actions.includes('warehouse_created'))
  assert.ok(actions.includes('rfq_created'))
  assert.ok(actions.includes('catalogue_price_changed'))
  assert.equal(audit.body.data.find(event => event.action === 'catalogue_price_changed').details.oldPrice, 420)

  const reset = await request('/reset', 'POST', {})
  assert.deepEqual(reset.body.data.branches, [])
  assert.deepEqual(reset.body.data.auditTrail, [])
})

test('approved purchase orders support invoice details, retailer-approved substitutes, dispatch, and delivery proof', async () => {
  await request('/reset', 'POST', {})
  const created = await request('/rfqs', 'POST', {
    retailerName: 'Rajesh Kirana Stores',
    message: '5 cartons Parle-G',
    supplierSlugs: ['sharma'],
    items: [{ brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 5, unit: 'carton', uncertain: false }],
  })
  assert.equal(created.status, 200)
  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 0,
    gst: 100,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: '7 days credit',
    validUntil: '2026-11-04',
  })
  assert.equal(quote.status, 200)
  await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'confirmed' })).body.data.status, 'confirmed')

  const invalidInvoice = await request('/rfqs/demo-001/invoice', 'PATCH', {
    invoiceNumber: 'ST-104',
    invoiceDate: '2026-11-01',
    gstin: 'invalid',
    fileName: 'invoice.pdf',
  })
  assert.equal(invalidInvoice.status, 400)
  const invalidInvoiceFile = await request('/rfqs/demo-001/invoice', 'PATCH', {
    invoiceNumber: 'ST-104',
    invoiceDate: '2026-11-01',
    gstin: '27ABCDE1234F1Z5',
    fileName: 'invoice.pdf',
    fileData: 'data:application/pdf;base64,AAAA',
  })
  assert.equal(invalidInvoiceFile.status, 400)
  const mismatchedInvoice = await request('/rfqs/demo-001/invoice', 'PATCH', {
    invoiceNumber: 'ST-103',
    invoiceDate: '2026-11-01',
    gstin: '27ABCDE1234F1Z5',
    fileName: 'invoice-mismatch.pdf',
    fileData: 'data:application/pdf;base64,JVBERi0xLjQKJSVFT0Y=',
    lines: [{ description: 'Wrong product', quantity: 4, unitPrice: 430 }],
  })
  assert.equal(mismatchedInvoice.status, 200)
  assert.equal(mismatchedInvoice.body.data.invoice.matchingStatus, 'mismatch')
  assert.deepEqual(mismatchedInvoice.body.data.invoice.matching[0].mismatches, ['quantity', 'unit_price', 'product'])
  const invoice = await request('/rfqs/demo-001/invoice', 'PATCH', {
    invoiceNumber: 'ST-104',
    invoiceDate: '2026-11-01',
    gstin: '27ABCDE1234F1Z5',
    fileName: 'invoice.pdf',
    fileData: 'data:application/pdf;base64,JVBERi0xLjQKJSVFT0Y=',
    lines: [{ description: 'Parle Parle-G Gold', quantity: 5, unitPrice: 420 }],
  })
  assert.equal(invoice.status, 200)
  assert.equal(invoice.body.data.invoice.gstin, '27ABCDE1234F1Z5')
  assert.equal(invoice.body.data.invoice.fileData, 'data:application/pdf;base64,JVBERi0xLjQKJSVFT0Y=')
  assert.equal(invoice.body.data.invoice.matchingStatus, 'matched')

  const shortage = await request('/rfqs/demo-001/shortages', 'POST', {
    itemIndex: 0,
    availableQuantity: 2,
    substitute: { brand: 'Parle', product: 'Parle-G Family Pack', pack: '800 g · 10 packets', unit: 'carton', unitPrice: 390 },
    note: 'Original pack is low in stock.',
  })
  assert.equal(shortage.status, 200)
  assert.equal(shortage.body.data.shortage.status, 'pending')
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'packed' })).body.data.status, 'packed')
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'dispatched' })).status, 409)
  const approvedSubstitute = await request(`/rfqs/demo-001/shortages/${shortage.body.data.shortage.id}`, 'PATCH', { approved: true })
  assert.equal(approvedSubstitute.status, 200)
  assert.equal(approvedSubstitute.body.data.status, 'packed')
  assert.equal(approvedSubstitute.body.data.items[0].product, 'Parle-G Family Pack')
  assert.equal(approvedSubstitute.body.data.quotes[0].prices[0], 390)
  assert.equal(approvedSubstitute.body.data.invoice.matchingStatus, 'mismatch')
  assert.deepEqual(approvedSubstitute.body.data.invoice.matching[0].mismatches, ['unit_price', 'product'])
  assert.equal((await request('/notifications/supplier')).body.data.some(item => item.type === 'shortage_approved'), true)

  const invalidPackedQuantities = await request('/rfqs/demo-001/status', 'PATCH', {
    status: 'dispatched',
    fulfilledQuantities: [6],
  })
  assert.equal(invalidPackedQuantities.status, 400)
  const dispatched = await request('/rfqs/demo-001/status', 'PATCH', {
    status: 'dispatched',
    fulfilledQuantities: [4],
  })
  assert.equal(dispatched.body.data.status, 'dispatched')
  assert.deepEqual(dispatched.body.data.fulfilledQuantities, [4])
  assert.equal(dispatched.body.data.invoice.matchingStatus, 'mismatch')
  assert.deepEqual(dispatched.body.data.invoice.matching[0].mismatches, ['quantity', 'unit_price', 'product'])
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'delivered' })).status, 400)
  const delivered = await request('/rfqs/demo-001/status', 'PATCH', {
    status: 'delivered',
    deliveryProof: { type: 'signature', value: 'R. Mehta' },
  })
  assert.equal(delivered.body.data.status, 'delivered')
  assert.equal(delivered.body.data.deliveryProof.value, 'R. Mehta')
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'received' })).body.data.status, 'received')

  await request('/reset', 'POST', {})
  await createOrder(['sharma'])
  await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: '7 days credit',
    validUntil: '2026-11-04',
  })
  await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })
  await request('/rfqs/demo-001/status', 'PATCH', { status: 'confirmed' })
  await request('/rfqs/demo-001/status', 'PATCH', { status: 'packed' })
  await request('/rfqs/demo-001/status', 'PATCH', { status: 'dispatched', fulfilledQuantities: [1] })
  const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII='
  const photoDelivery = await request('/rfqs/demo-001/status', 'PATCH', {
    status: 'delivered',
    deliveryProof: { type: 'photo', value: photo, fileName: 'delivery.png' },
  })
  assert.equal(photoDelivery.body.data.deliveryProof.value, photo)
  assert.equal(photoDelivery.body.data.deliveryProof.fileName, 'delivery.png')
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', {
    status: 'received',
  })).body.data.status, 'received')
  await request('/reset', 'POST', {})
})

test('multiple RFQs keep independent state and appear together in bootstrap', async () => {
  await request('/reset', 'POST', {})
  const deliveryDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const quoteExpiry = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  const address = { pincode: '400001', deliveryDate }
  const first = await createOrder(['sharma'], address)
  assert.equal(first.body.data.id, 'demo-001')
  await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 piece'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate,
    paymentTerms: '7 days credit',
    validUntil: quoteExpiry,
  })
  await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })
  const second = await createOrder(['sharma'], address)
  assert.equal(second.body.data.id, 'demo-002')
  await request('/rfqs/demo-002/quotes/sharma', 'POST', {
    prices: [450],
    moq: ['1 piece'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tuesday',
    deliveryDate,
    paymentTerms: '7 days credit',
    validUntil: quoteExpiry,
  })

  const bootstrap = await request('/bootstrap')
  const orders = bootstrap.body.data.orders
  assert.deepEqual(orders.map(order => order.id), ['demo-002', 'demo-001'])
  assert.equal(orders[0].quotes[0].total, 450)
  assert.equal(orders[0].status, 'quotes_ready')
  assert.equal(orders[1].quotes[0].total, 420)
  assert.equal(orders[1].status, 'approved')
  assert.equal(orders[0].deliveryAddress.pincode, '400001')
  assert.equal(orders[1].deliveryAddress.deliveryDate, deliveryDate)

  const firstProgress = await request('/rfqs/demo-001/status', 'PATCH', { status: 'confirmed' })
  assert.equal(firstProgress.body.data.status, 'confirmed')
  assert.equal((await request('/rfqs/demo-002/suppliers/sharma')).body.data.order.status, 'quotes_ready')
  await request('/reset', 'POST', {})
})

test('supplier khata tracks direct-payment details and rate-limits reminder records', async () => {
  const startingState = await request('/reset', 'POST', {})
  assert.equal(startingState.body.data.order.payment.paidAmount, null)
  assert.equal(startingState.body.data.order.payment.creditLimit, null)
  assert.equal(startingState.body.data.order.payment.dueDate, '')
  await createOrder(['sharma', 'kalbadevi'])
  await request('/rfqs/demo-001/quotes/kalbadevi', 'POST', {
    prices: [1500],
    moq: ['1 piece'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: 'Payment on delivery',
    validUntil: '2026-11-04',
  })
  const beforeApproval = await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', { paidAmount: 100 })
  assert.equal(beforeApproval.status, 409)

  const approved = await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'kalbadevi' })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.payment.paidAmount, null)
  assert.equal(approved.body.data.payment.creditLimit, null)
  assert.equal(approved.body.data.payment.dueDate, '')
  const total = approved.body.data.quotes.find(quote => quote.id === 'kalbadevi').total

  const wrongSupplier = await request('/rfqs/demo-001/payment/sharma', 'PATCH', { paidAmount: 100 })
  assert.equal(wrongSupplier.status, 403)
  const invalidPayment = await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', { paidAmount: total + 1 })
  assert.equal(invalidPayment.status, 400)
  assert.equal((await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', { upiId: 'not-a-upi-id' })).status, 400)

  const saved = await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', {
    paidAmount: 1000,
    creditLimit: 500,
    dueDate: '2026-11-12',
    upiId: 'shop@upi',
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.data.payment.paidAmount, 1000)
  assert.equal(saved.body.data.payment.creditLimit, 500)
  assert.equal(saved.body.data.payment.upiId, 'shop@upi')
  assert.equal((await request('/bootstrap')).body.data.order.payment.dueDate, '2026-11-12')

  const reminder = await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', { reminder: true })
  assert.equal(reminder.status, 200)
  assert.ok(reminder.body.data.payment.lastReminderAt)
  const repeatedReminder = await request('/rfqs/demo-001/payment/kalbadevi', 'PATCH', { reminder: true })
  assert.equal(repeatedReminder.status, 429)

  const nextOrder = await request('/rfqs', 'POST', {
    retailerName: 'Rajesh Kirana Stores',
    message: 'A repeat order from Rajesh Kirana Stores',
    supplierSlugs: ['kalbadevi'],
    items: [{ brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 1, unit: 'carton', uncertain: false }],
  })
  assert.equal(nextOrder.status, 200)
  await request(`/rfqs/${nextOrder.body.data.id}/quotes/kalbadevi`, 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: '7 days credit',
    validUntil: '2026-11-05',
  })
  const nextApproval = await request(`/rfqs/${nextOrder.body.data.id}/approval`, 'POST', { approved: true, supplierSlug: 'kalbadevi' })
  assert.equal(nextApproval.body.data.payment.creditLimit, null)
  assert.equal(nextApproval.body.data.payment.upiId, 'shop@upi')

  const reset = await request('/reset', 'POST', {})
  assert.equal(reset.body.data.order.payment.paidAmount, null)
  assert.equal(reset.body.data.order.payment.lastReminderAt, null)
})

test('follow-up settings enforce quiet hours, daily cap, and reorder approval configuration', async () => {
  await request('/reset', 'POST', {})
  const defaults = await request('/followups/settings')
  assert.equal(defaults.body.data.enabled.quoteDeadline, true)
  assert.equal(defaults.body.data.enabled.stockConfirmation, true)
  assert.equal(defaults.body.data.enabled.overdueDispatch, true)
  assert.equal(defaults.body.data.enabled.reorderDue, false)
  assert.deepEqual(defaults.body.data.quietHours, { start: '21:00', end: '08:00' })
  assert.equal(defaults.body.data.dailyMessageCap, 3)
  assert.deepEqual((await request('/followups')).body.data, [])

  const invalid = await request('/followups/settings', 'PATCH', {
    ...defaults.body.data,
    dailyMessageCap: 0,
  })
  assert.equal(invalid.status, 400)

  const missingReorderInterval = await request('/followups/settings', 'PATCH', {
    ...defaults.body.data,
    enabled: { ...defaults.body.data.enabled, reorderDue: true },
  })
  assert.equal(missingReorderInterval.status, 400)

  const updated = await request('/followups/settings', 'PATCH', {
    ...defaults.body.data,
    enabled: { ...defaults.body.data.enabled, reorderDue: true },
    reorderIntervalDays: 30,
    quietHours: { start: '22:00', end: '07:30' },
    dailyMessageCap: 4,
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.data.enabled.reorderDue, true)
  assert.equal(updated.body.data.reorderIntervalDays, 30)
  assert.equal(updated.body.data.dailyMessageCap, 4)
  await request('/reset', 'POST', {})
})

test('overdue dispatch follow-ups respect quiet hours and do not duplicate alerts', async () => {
  await request('/reset', 'POST', {})
  const defaults = (await request('/followups/settings')).body.data
  await request('/followups/settings', 'PATCH', {
    ...defaults,
    enabled: { quoteDeadline: false, stockConfirmation: false, overdueDispatch: true, reorderDue: false },
    quietHours: { start: '00:00', end: '00:00' },
    dailyMessageCap: 1,
  })
  await createOrder(['sharma'])
  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [1000],
    moq: ['1 piece'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Past due',
    deliveryDate: '2000-01-01',
    paymentTerms: 'Payment on delivery',
    validUntil: '2099-01-01',
    lineDetails: [{ stockStatus: 'available', availableQuantity: 1, deliveryDate: '2000-01-01' }],
  })
  assert.equal(quote.status, 200)
  assert.equal((await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })).status, 200)
  const first = await request('/notifications/supplier')
  const second = await request('/notifications/supplier')
  assert.equal(first.body.data.filter(item => item.type === 'followup_overdue_dispatch').length, 1)
  assert.equal(second.body.data.filter(item => item.type === 'followup_overdue_dispatch').length, 1)
  await request('/reset', 'POST', {})
})

test('demo API validates quote fields and explicit approval', async () => {
  await request('/reset', 'POST', {})
  await createOrder(['sharma', 'kalbadevi'])
  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', { prices: [-1] })
  assert.equal(quote.status, 400)
  assert.equal(quote.body.code, 'DEMO_ACTION_FAILED')

  const approval = await request('/rfqs/demo-001/approval', 'POST', { approved: false, supplierSlug: 'kalbadevi' })
  assert.equal(approval.status, 400)

  const status = await request('/rfqs/not-a-demo/status', 'PATCH', { status: 'received' })
  assert.equal(status.status, 404)
})

test('one requested supplier makes the RFQ ready after their quote arrives', async () => {
  await request('/reset', 'POST', {})
  const created = await request('/rfqs', 'POST', {
    retailerName: 'Rajesh Kirana Stores',
    message: '10 cartons Parle-G 1 kg',
    supplierSlugs: ['sharma'],
    items: [
      { brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 10, unit: 'carton', uncertain: false },
    ],
  })
  assert.equal(created.body.data.status, 'requested')

  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 250,
    gst: 100,
    discount: 0,
    deliveryLabel: 'Tomorrow, 1 Nov',
    deliveryDate: '2026-11-01',
    paymentTerms: '7 days credit',
    validUntil: '2026-11-02',
  })
  assert.equal(quote.body.data.order.status, 'quotes_ready')
})

test('supplier RFQ actions confirm line availability, expiry, rejection, and counter floors', async () => {
  await request('/reset', 'POST', {})
  const product = await importProduct()
  const created = await request('/rfqs', 'POST', {
    retailerName: 'Rajesh Kirana Stores',
    message: '10 cartons Parle-G',
    supplierSlugs: ['sharma'],
    items: [{ brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 10, unit: 'carton', uncertain: false }],
  })
  const beforeExpiry = Date.parse(created.body.data.expiresAt)
  const extended = await request('/rfqs/demo-001/quotes/sharma/extend', 'POST', { hours: 24 })
  assert.equal(extended.status, 200)
  assert.ok(Date.parse(extended.body.data.expiresAt) > beforeExpiry)
  assert.equal((await request('/rfqs/demo-001/quotes/sharma/extend', 'POST', { hours: 200 })).status, 400)

  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 250,
    gst: 100,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: '7 days credit',
    validUntil: '2026-11-04',
    lineDetails: [{ stockStatus: 'available', availableQuantity: 10, deliveryDate: '2026-11-02' }],
  })
  assert.equal(quote.status, 200)
  assert.equal(quote.body.data.quote.lineDetails[0].availableQuantity, 10)

  const pricing = (await request('/suppliers/sharma/pricing')).body.data.pricingControl
  pricing.quoteControls.floorPrices[product.id] = 410
  for (const tier of Object.values(pricing.tiers)) tier.paymentTerms = 'net7'
  pricing.freight = { type: 'flat', freeAbove: 0, flatFee: 0, pincodeCharges: {} }
  assert.equal((await request('/suppliers/sharma/pricing', 'PATCH', { pricingControl: pricing })).status, 200)
  const counter = await request('/rfqs/demo-001/counter-offers/sharma', 'POST', { prices: [400] })
  assert.equal(counter.status, 200)
  assert.equal(counter.body.data.quotes[0].counterOffer.status, 'pending')
  assert.equal((await request('/rfqs/demo-001/counter-offers/sharma/respond', 'POST', { action: 'accept' })).status, 400)
  const floorReply = await request('/rfqs/demo-001/counter-offers/sharma/respond', 'POST', { action: 'floor' })
  assert.equal(floorReply.status, 200)
  assert.equal(floorReply.body.data.quotes.find(item => item.id === 'sharma').prices[0], 410)

  const rejected = await request('/rfqs/demo-001/suppliers/sharma/reject', 'POST', { reason: 'Stock unavailable' })
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.data.supplierResponses.sharma.status, 'rejected')
  assert.equal((await request('/notifications/retailer')).body.data.some(item => item.type === 'quote_rejected'), true)
})

test('auto-quotes use saved prices for trusted standard items and wait for approval by default', async () => {
  await request('/reset', 'POST', {})
  const product = await importProduct()
  const imported = await request('/suppliers/sharma/retailers/import', 'POST', { phones: ['9876543210'] })
  const retailerId = imported.body.data.retailers[0].id
  const pricingControl = (await request('/suppliers/sharma/pricing')).body.data.pricingControl
  for (const tier of Object.values(pricingControl.tiers)) tier.paymentTerms = 'net7'
  pricingControl.freight = { type: 'flat', freeAbove: 0, flatFee: 0, pincodeCharges: {} }
  pricingControl.quoteControls = {
    trustedRetailerIds: [retailerId],
    standardProductIds: [product.id],
    autoQuoteEnabled: true,
    requireApproval: true,
    floorPrices: {},
  }
  assert.equal((await request('/suppliers/sharma/pricing', 'PATCH', { pricingControl })).status, 200)
  const requestBody = {
    retailerName: 'Rajesh Kirana Stores',
    message: '10 cartons Parle-G',
    supplierSlugs: ['sharma'],
    retailerIds: { sharma: retailerId },
    items: [{ brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', quantity: 10, unit: 'carton', uncertain: false }],
  }
  const created = await request('/rfqs', 'POST', requestBody)
  assert.equal(created.status, 200)
  assert.equal(created.body.data.quotes.some(quote => quote.id === 'sharma'), false)
  const supplierInbox = await request('/rfqs/demo-001/suppliers/sharma')
  assert.equal(supplierInbox.body.data.response.status, 'auto_quote_pending_approval')
  assert.equal(supplierInbox.body.data.autoQuoteDraft.prices[0], 420)

  pricingControl.quoteControls.requireApproval = false
  assert.equal((await request('/suppliers/sharma/pricing', 'PATCH', { pricingControl })).status, 200)
  const autoSent = await request('/rfqs', 'POST', requestBody)
  assert.equal(autoSent.status, 200)
  assert.equal(autoSent.body.data.quotes.find(quote => quote.id === 'sharma').prices[0], 420)
})

test('supplier catalogue import validates CSV rows and updates shared stock', async () => {
  await request('/reset', 'POST', {})
  const imported = await request('/catalogue/import', 'POST', {
    products: [
      { brand: 'Parle', product: 'Parle-G Gold', pack: '1 kg · 10 packets', unit: 'carton', stock: 18, price: 430 },
      { brand: 'New Brand', product: 'Demo Oats', pack: '500 g · 20 packs', unit: 'carton', stock: 25, price: 760 },
    ],
  })
  assert.equal(imported.status, 200)
  assert.equal(imported.body.data.imported, 2)
  assert.equal(imported.body.data.products.length, 2)
  const parleProduct = imported.body.data.products.find(product => product.brand === 'Parle')
  assert.equal(parleProduct.stock, 18)
  assert.equal(parleProduct.price, 430)
  assert.equal(imported.body.data.products.find(product => product.brand === 'New Brand').inStock, true)
  assert.equal((await request('/bootstrap')).body.data.products.length, 2)

  const invalid = await request('/catalogue/import', 'POST', {
    products: [{ brand: 'Bad', product: 'Stock', pack: '1 box', unit: 'box', stock: -1, price: 10 }],
  })
  assert.equal(invalid.status, 400)
  assert.equal(invalid.body.code, 'DEMO_ACTION_FAILED')

  const duplicate = await request('/catalogue/import', 'POST', {
    products: [
      { brand: 'Same', product: 'Item', pack: '1 box', unit: 'box', stock: 1, price: 10 },
      { brand: 'same', product: 'item', pack: '1 box', unit: 'box', stock: 2, price: 11 },
    ],
  })
  assert.equal(duplicate.status, 400)
  assert.equal((await request('/reset', 'POST')).body.data.products.length, 0)
})

test('oversized catalogue imports return an explicit request-too-large error', async () => {
  const response = await request('/catalogue/import', 'POST', {
    products: [{ brand: 'A'.repeat(300000) }],
  })

  assert.equal(response.status, 413)
  assert.equal(response.body.code, 'REQUEST_TOO_LARGE')
})

test('supplier onboarding saves profiles, staff roles, and existing retailer phone imports', async () => {
  await request('/reset', 'POST', {})
  const bootstrap = await request('/bootstrap')
  assert.equal(bootstrap.body.data.suppliers[0].profile.shopName, '')

  const profile = await request('/suppliers/sharma/profile', 'PATCH', {
    profile: {
      shopName: 'Sharma Traders',
      gstin: '27ABCDE1234F1Z5',
      address: 'Masjid Bunder, Mumbai',
      photos: [],
      categories: ['Biscuits', 'Cleaning'],
      brands: ['Parle', 'Surf Excel'],
      pincodes: ['400001', '400003'],
      deliveryDays: ['Mon', 'Wed', 'Fri'],
      cutoffTime: '14:00',
    },
  })
  assert.equal(profile.status, 200)
  assert.equal(profile.body.data.profile.gstin, '27ABCDE1234F1Z5')
  assert.equal((await request('/suppliers/sharma/profile', 'PATCH', { profile: { ...profile.body.data.profile, gstin: 'invalid' } })).status, 400)
  assert.equal((await request('/suppliers/sharma/staff/sharma-owner', 'DELETE')).status, 404)

  const staff = await request('/suppliers/sharma/staff', 'POST', { name: 'Asha', phone: '+91 98765 43210', role: 'sales' })
  assert.equal(staff.status, 200)
  assert.equal(staff.body.data.length, 1)
  assert.equal((await request('/suppliers/sharma/staff', 'POST', { name: 'Duplicate', phone: '9876543210', role: 'accounts' })).status, 409)
  const removedStaff = await request(`/suppliers/sharma/staff/${staff.body.data[0].id}`, 'DELETE')
  assert.equal(removedStaff.status, 200)
  assert.equal(removedStaff.body.data.length, 0)

  const retailerImport = await request('/suppliers/sharma/retailers/import', 'POST', { phones: ['9876543210', '+91 98765 43210', '9123456789'] })
  assert.equal(retailerImport.body.data.imported, 2)
  assert.equal(retailerImport.body.data.skipped, 1)
  assert.equal(retailerImport.body.data.retailers[0].phone, '+919876543210')
  assert.equal((await request('/suppliers/sharma/retailers/import', 'POST', { phones: ['12345'] })).status, 400)

  const reset = await request('/reset', 'POST', {})
  assert.equal(reset.body.data.suppliers[0].staff.length, 0)
  assert.equal(reset.body.data.suppliers[0].retailers.length, 0)
})

test('catalogue supports product details, price history, scheduled bulk changes, stock status, and schemes', async () => {
  await request('/reset', 'POST', {})
  const product = await importProduct()
  const updated = await request(`/catalogue/${product.id}`, 'PATCH', {
    category: 'Biscuits',
    unitsPerCase: 10,
    barcode: '8901234567890',
    hsn: '19053100',
    price: 440,
  })
  assert.equal(updated.body.data.price, 440)
  assert.equal(updated.body.data.category, 'Biscuits')
  assert.equal(updated.body.data.unitsPerCase, 10)
  assert.equal(updated.body.data.priceHistory.at(-1).price, 440)

  const bulk = await request('/catalogue/bulk-price', 'POST', {
    scope: 'brand',
    value: 'Parle',
    percentage: 10,
    effectiveDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  })
  assert.equal(bulk.status, 200)
  assert.equal(bulk.body.data.updated, 1)
  assert.equal(bulk.body.data.scheduled, true)
  assert.equal(bulk.body.data.products.find(item => item.id === product.id).price, 440)
  assert.equal(bulk.body.data.products.find(item => item.id === product.id).pendingPriceChanges[0].price, 484)

  const todayBulk = await request('/catalogue/bulk-price', 'POST', {
    scope: 'category',
    value: 'Biscuits',
    percentage: 5,
    effectiveDate: new Date().toISOString().slice(0, 10),
  })
  assert.equal(todayBulk.body.data.products.find(item => item.id === product.id).price, 462)
  assert.equal((await request('/catalogue/bulk-price', 'POST', { scope: 'brand', value: 'Missing', percentage: 10 })).status, 404)

  const stock = await request(`/catalogue/${product.id}/stock-status`, 'PATCH', { status: 'low_stock' })
  assert.equal(stock.body.data.stockStatus, 'low_stock')
  assert.equal((await request(`/catalogue/${product.id}/stock-status`, 'PATCH', { status: 'unknown' })).status, 400)

  const scheme = await request('/catalogue/schemes', 'POST', {
    name: 'Case deal',
    type: 'buy_x_get_y',
    quantity: 10,
    reward: 1,
    productIds: [product.id],
    startDate: '2026-10-31',
    endDate: '2026-11-30',
  })
  assert.equal(scheme.status, 200)
  assert.equal(scheme.body.data.schemes.length, 1)
  assert.deepEqual((await request('/bootstrap')).body.data.products.find(item => item.id === product.id).schemes, [scheme.body.data.scheme.id])
  assert.equal((await request(`/catalogue/schemes/${scheme.body.data.scheme.id}`, 'DELETE')).body.data.schemes.length, 0)
  assert.equal((await request('/reset', 'POST', {})).body.data.schemes.length, 0)
})

test('supplier pricing controls assign private tiers and freight without changing catalogue prices', async () => {
  await request('/reset', 'POST', {})
  const product = await importProduct()
  const retailerImport = await request('/suppliers/sharma/retailers/import', 'POST', { phones: ['9876543210'] })
  const retailerId = retailerImport.body.data.retailers[0].id
  const scheme = await request('/catalogue/schemes', 'POST', {
    name: 'Tier A case offer',
    type: 'buy_x_get_y',
    quantity: 10,
    reward: 1,
    productIds: [product.id],
    startDate: '2026-10-31',
    endDate: '2026-11-30',
  })
  const initial = await request('/bootstrap')
  const supplier = initial.body.data.suppliers.find(item => item.slug === 'sharma')
  assert.equal('pricingControl' in supplier, false)
  await createOrder(['sharma'])
  const activeOrder = await request('/bootstrap')
  assert.equal('pricingControl' in activeOrder.body.data.order.suppliers.find(item => item.slug === 'sharma'), false)
  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [100],
    moq: ['1 piece'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-02',
    paymentTerms: 'Payment on delivery',
    validUntil: '2026-11-04',
  })
  assert.equal(quote.status, 200)
  assert.equal('pricingControl' in quote.body.data.quote.supplier, false)
  const supplierPricing = await request('/suppliers/sharma/pricing')
  const pricingControl = supplierPricing.body.data.pricingControl
  for (const tier of Object.values(pricingControl.tiers)) tier.paymentTerms = 'net7'
  pricingControl.tiers.A.priceAdjustmentPercent = -5
  pricingControl.tiers.A.schemeIds = [scheme.body.data.scheme.id]
  pricingControl.tiers.A.visibleProductIds = [product.id]
  pricingControl.retailerRules[retailerId] = { tier: 'A', paymentTerms: 'net15', minimumOrderValue: 15000 }
  pricingControl.productMinimums[product.id] = 5
  pricingControl.freight = {
    type: 'per_pincode',
    freeAbove: 10000,
    flatFee: 0,
    pincodeCharges: { '400001': 75 },
  }

  const saved = await request('/suppliers/sharma/pricing', 'PATCH', { pricingControl })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.data.pricingControl.tiers.A.priceAdjustmentPercent, -5)
  assert.deepEqual(saved.body.data.pricingControl.tiers.A.schemeIds, [scheme.body.data.scheme.id])
  assert.equal(saved.body.data.pricingControl.retailerRules[retailerId].paymentTerms, 'net15')
  assert.equal(saved.body.data.pricingControl.freight.pincodeCharges['400001'], 75)
  assert.equal(saved.body.data.pricingControl.productMinimums[product.id], 5)
  assert.equal((await request('/bootstrap')).body.data.products.find(item => item.id === product.id).price, 420)

  pricingControl.tiers.A.priceAdjustmentPercent = -100
  const invalid = await request('/suppliers/sharma/pricing', 'PATCH', { pricingControl })
  assert.equal(invalid.status, 400)
  assert.equal((await request('/suppliers/sharma/pricing')).body.data.pricingControl.tiers.A.priceAdjustmentPercent, -5)
})

test('photo rate-card parsing reports missing AI configuration explicitly', async () => {
  const parsed = await request('/catalogue/parse-photo', 'POST', {
    image: `data:image/jpeg;base64,${'a'.repeat(100)}`,
  })
  assert.equal(parsed.status, 503)
  assert.equal(parsed.body.code, 'AI_NOT_CONFIGURED')
})

test('retailer trust feedback supports delivery reviews, supplier replies, and dispute resolution logs', async () => {
  await request('/reset', 'POST', {})
  const created = await createOrder(['sharma'])
  assert.equal(created.status, 200)

  const quote = await request('/rfqs/demo-001/quotes/sharma', 'POST', {
    prices: [420],
    moq: ['1 carton'],
    freight: 0,
    gst: 0,
    discount: 0,
    deliveryLabel: 'Tomorrow',
    deliveryDate: '2026-11-03',
    paymentTerms: 'On delivery',
    validUntil: '2026-11-04',
  })
  assert.equal(quote.status, 200)
  assert.equal((await request('/rfqs/demo-001/approval', 'POST', { approved: true, supplierSlug: 'sharma' })).status, 200)
  const prematureReview = await request('/rfqs/demo-001/reviews', 'POST', {
    supplierSlug: 'sharma',
    rating: 5,
    comment: 'Great service',
  })
  assert.equal(prematureReview.status, 409)
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'preparing' })).status, 200)
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'ready_for_pickup' })).status, 200)
  assert.equal((await request('/rfqs/demo-001/status', 'PATCH', { status: 'received' })).status, 200)

  const review = await request('/rfqs/demo-001/reviews', 'POST', {
    supplierSlug: 'sharma',
    rating: 4,
    comment: 'Order received in good condition.',
  })
  assert.equal(review.status, 200)
  const reviewId = review.body.data.retailerReviews[0].id
  const reply = await request(`/suppliers/sharma/reviews/${reviewId}/reply`, 'PATCH', { reply: 'Thank you for the feedback.' })
  assert.equal(reply.body.data.retailerReviews[0].reply, 'Thank you for the feedback.')
  assert.equal((await request('/rfqs/demo-001/reviews', 'POST', { supplierSlug: 'sharma', rating: 5, comment: '' })).status, 409)

  const dispute = await request('/rfqs/demo-001/disputes', 'POST', {
    supplierSlug: 'sharma',
    category: 'damaged',
    itemIndex: 0,
    description: 'One carton arrived with damaged packaging.',
    photoProof: { fileName: 'damage.png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
  })
  assert.equal(dispute.status, 200)
  const disputeId = dispute.body.data.orderDisputes[0].id
  assert.equal(dispute.body.data.orderDisputes[0].photoProof.fileName, 'damage.png')
  assert.equal(dispute.body.data.orderDisputes[0].item.product, 'Product')
  assert.equal('dataUrl' in (await request('/bootstrap')).body.data.orderDisputes[0].photoProof, false)
  const inReview = await request(`/suppliers/sharma/disputes/${disputeId}`, 'PATCH', { status: 'in_review', message: 'We are checking the packing record.' })
  assert.equal(inReview.body.data.orderDisputes[0].resolutionLog.length, 2)
  const creditOffer = await request(`/suppliers/sharma/disputes/${disputeId}`, 'PATCH', { status: 'credit_offered', creditAmount: 100, message: 'Offering a credit for the damaged carton.' })
  assert.equal(creditOffer.body.data.orderDisputes[0].status, 'credit_offered')
  assert.equal(creditOffer.body.data.orderDisputes[0].supplierResponse.creditAmount, 100)
  const creditAccepted = await request(`/rfqs/demo-001/disputes/${disputeId}/credit-response`, 'PATCH', {
    supplierSlug: 'sharma',
    accepted: true,
    message: 'I accept the credit note offer.',
  })
  assert.equal(creditAccepted.body.data.orderDisputes[0].status, 'resolved')
  assert.equal(creditAccepted.body.data.orderDisputes[0].resolutionLog.length, 4)
  const wrongItem = await request('/rfqs/demo-001/disputes', 'POST', {
    supplierSlug: 'sharma',
    category: 'wrong_item',
    itemIndex: 0,
    description: 'A different product arrived in this order line.',
    photoProof: { fileName: 'wrong.png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
  })
  assert.equal(wrongItem.status, 200)
  const acceptedClaim = await request(`/suppliers/sharma/disputes/${wrongItem.body.data.orderDisputes[0].id}`, 'PATCH', {
    status: 'accepted',
    message: 'We confirmed the item was picked incorrectly.',
  })
  assert.equal(acceptedClaim.body.data.orderDisputes[0].status, 'accepted')
  const missingEvidence = await request('/rfqs/demo-001/disputes', 'POST', {
    supplierSlug: 'sharma',
    category: 'shortage',
    itemIndex: 0,
    description: 'The received quantity was lower than the order.',
  })
  assert.equal(missingEvidence.status, 400)
  const invalidClaimResponse = await request(`/suppliers/sharma/disputes/${wrongItem.body.data.orderDisputes[0].id}`, 'PATCH', {
    status: 'rejected',
    message: '',
  })
  assert.equal(invalidClaimResponse.status, 409)
  const secondDispute = await request('/rfqs/demo-001/disputes', 'POST', {
    supplierSlug: 'sharma',
    category: 'damaged',
    itemIndex: 0,
    description: 'The outer carton has a visible tear.',
    photoProof: { fileName: 'carton.png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
  })
  const secondDisputeId = secondDispute.body.data.orderDisputes[0].id
  await request(`/suppliers/sharma/disputes/${secondDisputeId}`, 'PATCH', {
    status: 'credit_offered',
    creditAmount: 50,
    message: 'Offering a small credit for the damaged packaging.',
  })
  const declinedCredit = await request(`/rfqs/demo-001/disputes/${secondDisputeId}/credit-response`, 'PATCH', {
    supplierSlug: 'sharma',
    accepted: false,
    message: 'Please arrange a replacement instead.',
  })
  assert.equal(declinedCredit.body.data.orderDisputes[0].status, 'in_review')
  const rejectedClaim = await request(`/suppliers/sharma/disputes/${secondDisputeId}`, 'PATCH', {
    status: 'rejected',
    message: 'Inspection did not find damage affecting the goods.',
  })
  assert.equal(rejectedClaim.body.data.orderDisputes[0].status, 'rejected')
  const photo = await request(`/suppliers/sharma/disputes/${disputeId}/photo`)
  assert.equal(photo.body.data.fileName, 'damage.png')
  assert.equal(photo.body.data.dataUrl, 'data:image/png;base64,iVBORw0KGgo=')
  assert.equal((await request('/bootstrap')).body.data.retailerReviews[0].reply, 'Thank you for the feedback.')
  assert.equal((await request('/reset', 'POST', {})).body.data.orderDisputes.length, 0)
})
