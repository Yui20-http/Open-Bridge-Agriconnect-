const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  const payload = await response.json()
  if (!response.ok) {
    const error = new Error(payload.error || `API request failed with status ${response.status}.`)
    error.status = response.status
    error.code = payload.code
    throw error
  }
  return payload
}

const jsonBody = (value) => JSON.stringify(value)

export const apiClient = {
  health: () => request('/health'),
  ai: {
    status: () => request('/integrations/ai/status'),
    parseOrder: (message) => request('/integrations/ai/parse-order', {
      method: 'POST',
      body: jsonBody({ message }),
    }).then((response) => response.data),
  },
  integrations: {
    whatsappStatus: () => request('/integrations/whatsapp/status'),
    erpStatus: () => request('/integrations/erp/status'),
  },
  market: {
    mandiPrices: ({ commodity = '', district = '' } = {}) => {
      const params = new URLSearchParams()
      if (commodity) params.set('commodity', commodity)
      if (district) params.set('district', district)
      return request(`/market/mandi${params.size ? `?${params}` : ''}`).then(response => response.data)
    },
  },
  demo: {
    bootstrap: () => request('/demo/bootstrap').then(response => response.data),
    saveRetailerProfile: profile => request('/demo/retailer/profile', {
      method: 'POST',
      body: jsonBody(profile),
    }).then(response => response.data),
    connectRetailerSuppliers: ({ phones, invitedSupplierSlug = '' }) => request('/demo/retailer/suppliers/connect', {
      method: 'POST',
      body: jsonBody({ phones, invitedSupplierSlug }),
    }).then(response => response.data),
    addRetailerSupplier: supplier => request('/demo/retailer/suppliers', {
      method: 'POST',
      body: jsonBody(supplier),
    }).then(response => response.data),
    updateRetailerSupplier: (entryId, changes) => request(`/demo/retailer/suppliers/${encodeURIComponent(entryId)}`, {
      method: 'PATCH',
      body: jsonBody(changes),
    }).then(response => response.data),
    offlineCatalogue: async () => {
      const response = await fetch(`${apiBaseUrl}/demo/catalogue/offline`, { headers: { Accept: 'application/json' } })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || `API request failed with status ${response.status}.`)
      return {
        ...payload.data,
        fromCache: response.headers.get('x-orderbridge-cache') === 'hit',
        cacheStoreFailed: response.headers.get('x-orderbridge-cache-store') === 'failed',
      }
    },
    auditTrail: () => request('/demo/audit').then(response => response.data),
    createBranch: branch => request('/demo/branches', { method: 'POST', body: jsonBody(branch) }).then(response => response.data),
    createWarehouse: (branchId, warehouse) => request(`/demo/branches/${encodeURIComponent(branchId)}/warehouses`, {
      method: 'POST',
      body: jsonBody(warehouse),
    }).then(response => response.data),
    reset: () => request('/demo/reset', { method: 'POST', body: jsonBody({}) }).then(response => response.data),
    createRfq: (rfq) => request('/demo/rfqs', { method: 'POST', body: jsonBody(rfq) }).then(response => response.data),
    notifications: (recipient) => request(`/demo/notifications/${encodeURIComponent(recipient)}`).then(response => response.data),
    markNotificationsRead: (recipient) => request(`/demo/notifications/${encodeURIComponent(recipient)}/read`, {
      method: 'POST',
      body: jsonBody({}),
    }).then(response => response.data),
    followupSettings: () => request('/demo/followups/settings').then(response => response.data),
    updateFollowupSettings: settings => request('/demo/followups/settings', {
      method: 'PATCH',
      body: jsonBody(settings),
    }).then(response => response.data),
    followups: () => request('/demo/followups').then(response => response.data),
    approveFollowup: (id, message) => request(`/demo/followups/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: jsonBody({ message }),
    }).then(response => response.data),
    sendQuote: (rfqId, supplierSlug, quote) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/quotes/${encodeURIComponent(supplierSlug)}`, {
      method: 'POST',
      body: jsonBody(quote),
    }).then(response => response.data),
    supplierRfq: (rfqId, supplierSlug) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/suppliers/${encodeURIComponent(supplierSlug)}`).then(response => response.data),
    rejectRfq: (rfqId, supplierSlug, reason = '') => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/suppliers/${encodeURIComponent(supplierSlug)}/reject`, {
      method: 'POST',
      body: jsonBody({ reason }),
    }).then(response => response.data),
    extendQuote: (rfqId, supplierSlug, hours = 24) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/quotes/${encodeURIComponent(supplierSlug)}/extend`, {
      method: 'POST',
      body: jsonBody({ hours }),
    }).then(response => response.data),
    createCounterOffer: (rfqId, supplierSlug, offer) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/counter-offers/${encodeURIComponent(supplierSlug)}`, {
      method: 'POST',
      body: jsonBody(offer),
    }).then(response => response.data),
    respondCounterOffer: (rfqId, supplierSlug, response) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/counter-offers/${encodeURIComponent(supplierSlug)}/respond`, {
      method: 'POST',
      body: jsonBody(response),
    }).then(response => response.data),
    approve: (rfqId, approval) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/approval`, {
      method: 'POST',
      body: jsonBody(approval),
    }).then(response => response.data),
    updateOrderStatus: (rfqId, status, details = {}) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/status`, {
      method: 'PATCH',
      body: jsonBody({ status, ...details }),
    }).then(response => response.data),
    submitRetailerReview: (rfqId, review) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/reviews`, {
      method: 'POST',
      body: jsonBody(review),
    }).then(response => response.data),
    createDispute: (rfqId, dispute) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/disputes`, {
      method: 'POST',
      body: jsonBody(dispute),
    }).then(response => response.data),
    respondToCreditOffer: (rfqId, disputeId, supplierSlug, accepted, message) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/disputes/${encodeURIComponent(disputeId)}/credit-response`, {
      method: 'PATCH',
      body: jsonBody({ supplierSlug, accepted, message }),
    }).then(response => response.data),
    replyToRetailerReview: (supplierSlug, reviewId, reply) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/reviews/${encodeURIComponent(reviewId)}/reply`, {
      method: 'PATCH',
      body: jsonBody({ reply }),
    }).then(response => response.data),
    disputePhoto: (supplierSlug, disputeId) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/disputes/${encodeURIComponent(disputeId)}/photo`).then(response => response.data),
    updateDispute: (supplierSlug, disputeId, update) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/disputes/${encodeURIComponent(disputeId)}`, {
      method: 'PATCH',
      body: jsonBody(update),
    }).then(response => response.data),
    saveInvoice: (rfqId, invoice) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/invoice`, {
      method: 'PATCH',
      body: jsonBody(invoice),
    }).then(response => response.data),
    updatePayment: (rfqId, supplierSlug, payment) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/payment/${encodeURIComponent(supplierSlug)}`, {
      method: 'PATCH',
      body: jsonBody(payment),
    }).then(response => response.data),
    reportShortage: (rfqId, shortage) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/shortages`, {
      method: 'POST',
      body: jsonBody(shortage),
    }).then(response => response.data),
    respondShortage: (rfqId, shortageId, approved) => request(`/demo/rfqs/${encodeURIComponent(rfqId)}/shortages/${encodeURIComponent(shortageId)}`, {
      method: 'PATCH',
      body: jsonBody({ approved }),
    }).then(response => response.data),
    updateCatalogue: (productId, values) => request(`/demo/catalogue/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: jsonBody(values),
    }).then(response => response.data),
    importCatalogue: products => request('/demo/catalogue/import', {
      method: 'POST',
      body: jsonBody({ products }),
    }).then(response => response.data),
    parseRateCardPhoto: image => request('/demo/catalogue/parse-photo', {
      method: 'POST',
      body: jsonBody({ image }),
    }).then(response => response.data),
    updateCatalogueStockStatus: (productId, status) => request(`/demo/catalogue/${encodeURIComponent(productId)}/stock-status`, {
      method: 'PATCH',
      body: jsonBody({ status }),
    }).then(response => response.data),
    bulkUpdateCataloguePrices: values => request('/demo/catalogue/bulk-price', {
      method: 'POST',
      body: jsonBody(values),
    }).then(response => response.data),
    createCatalogueScheme: scheme => request('/demo/catalogue/schemes', {
      method: 'POST',
      body: jsonBody(scheme),
    }).then(response => response.data),
    deleteCatalogueScheme: schemeId => request(`/demo/catalogue/schemes/${encodeURIComponent(schemeId)}`, {
      method: 'DELETE',
    }).then(response => response.data),
    supplierPricing: supplierSlug => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/pricing`).then(response => response.data),
    updateSupplier: (supplierSlug, values) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}`, {
      method: 'PATCH',
      body: jsonBody(values),
    }).then(response => response.data),
    updateSupplierPricing: (supplierSlug, pricingControl) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/pricing`, {
      method: 'PATCH',
      body: jsonBody({ pricingControl }),
    }).then(response => response.data),
    updateSupplierProfile: (supplierSlug, profile) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/profile`, {
      method: 'PATCH',
      body: jsonBody({ profile }),
    }).then(response => response.data),
    addSupplierStaff: (supplierSlug, staff) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/staff`, {
      method: 'POST',
      body: jsonBody(staff),
    }).then(response => response.data),
    removeSupplierStaff: (supplierSlug, staffId) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/staff/${encodeURIComponent(staffId)}`, {
      method: 'DELETE',
    }).then(response => response.data),
    importRetailers: (supplierSlug, phones) => request(`/demo/suppliers/${encodeURIComponent(supplierSlug)}/retailers/import`, {
      method: 'POST',
      body: jsonBody({ phones }),
    }).then(response => response.data),
  },
  suppliers: {
    list: () => request('/suppliers').then((response) => response.data),
  },
  products: {
    list: () => request('/products').then((response) => response.data),
  },
  rfqs: {
    list: () => request('/rfqs').then((response) => response.data),
    create: (rfq) => request('/rfqs', { method: 'POST', body: jsonBody(rfq) }).then((response) => response.data),
    get: (rfqId) => request(`/rfqs/${encodeURIComponent(rfqId)}`).then((response) => response.data),
    quotes: (rfqId) => request(`/rfqs/${encodeURIComponent(rfqId)}/quotes`).then((response) => response.data),
    submitQuote: (rfqId, quote) => request(`/rfqs/${encodeURIComponent(rfqId)}/quotes`, {
      method: 'POST',
      body: jsonBody(quote),
    }).then((response) => response.data),
    approve: (rfqId, approval) => request(`/rfqs/${encodeURIComponent(rfqId)}/approval`, {
      method: 'POST',
      body: jsonBody(approval),
    }).then((response) => response.data),
  },
  chat: {
    list: (supplierSlug) => request(`/chat/${encodeURIComponent(supplierSlug)}/messages`).then((response) => response.data),
    send: (supplierSlug, message) => request(`/chat/${encodeURIComponent(supplierSlug)}/messages`, {
      method: 'POST',
      body: jsonBody(message),
    }).then((response) => response.data),
  },
}
