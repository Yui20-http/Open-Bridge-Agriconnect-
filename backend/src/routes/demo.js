import { Router } from 'express'
import { IntegrationError } from '../services/openAiOrderParser.js'
import { parseRateCardImage } from '../services/openAiRateCardParser.js'
import {
  approveDemoOrder,
  addDemoSupplierStaff,
  bulkUpdateDemoCataloguePrices,
  createDemoRfq,
  createDemoCatalogueScheme,
  deleteDemoCatalogueScheme,
  getDemoBootstrap,
  getOfflineDemoCatalogue,
  hasDemoOrder,
  withDemoOrderContext,
  withNewDemoOrderContext,
  addDemoRetailerSupplier,
  updateDemoRetailerSupplier,
  saveDemoRetailerProfile,
  connectDemoRetailerSuppliers,
  listDemoAuditTrail,
  createDemoBranch,
  createDemoWarehouse,
  getDemoDisputePhoto,
  getDemoSupplierRfq,
  getDemoSupplierPricing,
  importDemoRetailers,
  importDemoCatalogue,
  listDemoNotifications,
  markDemoNotificationsRead,
  getDemoFollowupSettings,
  updateDemoFollowupSettings,
  listDemoFollowups,
  approveDemoFollowup,
  resetDemoState,
  createDemoShortage,
  createDemoDispute,
  respondToDemoCreditOffer,
  respondDemoShortage,
  replyToDemoRetailerReview,
  saveDemoInvoice,
  createDemoCounterOffer,
  extendDemoQuote,
  rejectDemoRfq,
  respondDemoCounterOffer,
  removeDemoSupplierStaff,
  submitDemoQuote,
  updateDemoCatalogue,
  updateDemoCatalogueStockStatus,
  updateDemoOrderStatus,
  updateDemoPayment,
  updateDemoDispute,
  updateDemoSupplier,
  updateDemoSupplierPricing,
  updateDemoSupplierProfile,
  submitDemoRetailerReview,
} from '../services/demoState.js'

const router = Router()
const response = (res, result) => {
  if (result.error) return res.status(result.status).json({ error: result.error, code: 'DEMO_ACTION_FAILED' })
  return res.json(result)
}

router.get('/bootstrap', (_req, res) => res.json({ data: getDemoBootstrap() }))
router.param('rfqId', (req, res, next, rfqId) => {
  if (!hasDemoOrder(rfqId)) return res.status(404).json({ error: 'Demo RFQ not found.', code: 'DEMO_RFQ_NOT_FOUND' })
  withDemoOrderContext(rfqId, next)
})
router.get('/catalogue/offline', (_req, res) => res.json(getOfflineDemoCatalogue()))
router.get('/audit', (_req, res) => res.json(listDemoAuditTrail()))
router.post('/retailer/profile', (req, res) => response(res, saveDemoRetailerProfile(req.body ?? {})))
router.post('/retailer/suppliers/connect', (req, res) => response(res, connectDemoRetailerSuppliers(req.body ?? {})))
router.post('/retailer/suppliers', (req, res) => response(res, addDemoRetailerSupplier(req.body ?? {})))
router.patch('/retailer/suppliers/:entryId', (req, res) => response(res, updateDemoRetailerSupplier(req.params.entryId, req.body ?? {})))
router.post('/branches', (req, res) => response(res, createDemoBranch(req.body ?? {})))
router.post('/branches/:branchId/warehouses', (req, res) => response(res, createDemoWarehouse(req.params.branchId, req.body ?? {})))
router.post('/reset', (_req, res) => res.json({ data: resetDemoState() }))
router.post('/rfqs', (req, res) => withNewDemoOrderContext(() => {
  const result = createDemoRfq(req.body ?? {})
  if (result.error) {
    response(res, result)
    return result
  }
  res.json(result)
  return result
}))

router.get('/notifications/:recipient', (req, res) => {
  if (!['retailer', 'supplier'].includes(req.params.recipient)) {
    return res.status(400).json({ error: 'Select a supported demo account.', code: 'INVALID_DEMO_ACCOUNT' })
  }
  res.json({ data: listDemoNotifications(req.params.recipient) })
})

router.post('/notifications/:recipient/read', (req, res) => {
  if (!['retailer', 'supplier'].includes(req.params.recipient)) {
    return res.status(400).json({ error: 'Select a supported demo account.', code: 'INVALID_DEMO_ACCOUNT' })
  }
  res.json(markDemoNotificationsRead(req.params.recipient))
})

router.get('/followups/settings', (_req, res) => res.json(getDemoFollowupSettings()))
router.patch('/followups/settings', (req, res) => response(res, updateDemoFollowupSettings(req.body ?? {})))
router.get('/followups', (_req, res) => res.json(listDemoFollowups()))
router.post('/followups/:followupId/approve', (req, res) => response(res, approveDemoFollowup(req.params.followupId, req.body ?? {})))

router.post('/rfqs/:rfqId/quotes/:supplierSlug', (req, res) => {
  return response(res, submitDemoQuote(req.params.supplierSlug, req.body ?? {}))
})

router.get('/rfqs/:rfqId/suppliers/:supplierSlug', (req, res) => {
  return response(res, getDemoSupplierRfq(req.params.supplierSlug))
})

router.post('/rfqs/:rfqId/counter-offers/:supplierSlug', (req, res) => {
  return response(res, createDemoCounterOffer(req.params.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/counter-offers/:supplierSlug/respond', (req, res) => {
  return response(res, respondDemoCounterOffer(req.params.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/quotes/:supplierSlug/extend', (req, res) => {
  return response(res, extendDemoQuote(req.params.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/suppliers/:supplierSlug/reject', (req, res) => {
  return response(res, rejectDemoRfq(req.params.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/approval', (req, res) => {
  return response(res, approveDemoOrder(req.body ?? {}))
})

router.patch('/rfqs/:rfqId/status', (req, res) => {
  return response(res, updateDemoOrderStatus(req.body?.status, req.body ?? {}))
})

router.post('/rfqs/:rfqId/reviews', (req, res) => {
  return response(res, submitDemoRetailerReview(req.body?.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/disputes', (req, res) => {
  return response(res, createDemoDispute(req.body ?? {}))
})

router.patch('/rfqs/:rfqId/disputes/:disputeId/credit-response', (req, res) => {
  return response(res, respondToDemoCreditOffer(req.body?.supplierSlug, req.params.disputeId, req.body ?? {}))
})

router.patch('/suppliers/:supplierSlug/reviews/:reviewId/reply', (req, res) =>
  response(res, replyToDemoRetailerReview(req.params.supplierSlug, req.params.reviewId, req.body ?? {})))

router.get('/suppliers/:supplierSlug/disputes/:disputeId/photo', (req, res) =>
  response(res, getDemoDisputePhoto(req.params.supplierSlug, req.params.disputeId)))

router.patch('/suppliers/:supplierSlug/disputes/:disputeId', (req, res) =>
  response(res, updateDemoDispute(req.params.supplierSlug, req.params.disputeId, req.body ?? {})))

router.patch('/rfqs/:rfqId/invoice', (req, res) => {
  return response(res, saveDemoInvoice(req.body ?? {}))
})

router.patch('/rfqs/:rfqId/payment/:supplierSlug', (req, res) => {
  return response(res, updateDemoPayment(req.params.supplierSlug, req.body ?? {}))
})

router.post('/rfqs/:rfqId/shortages', (req, res) => {
  return response(res, createDemoShortage(req.body ?? {}))
})

router.patch('/rfqs/:rfqId/shortages/:shortageId', (req, res) => {
  return response(res, respondDemoShortage(req.params.shortageId, req.body?.approved))
})

router.patch('/catalogue/:productId', (req, res) => response(res, updateDemoCatalogue(req.params.productId, req.body ?? {})))
router.post('/catalogue/import', (req, res) => response(res, importDemoCatalogue(req.body ?? {})))
router.post('/catalogue/parse-photo', async (req, res) => {
  try {
    const products = await parseRateCardImage(req.body?.image)
    return res.json({ data: { products } })
  } catch (error) {
    if (error instanceof IntegrationError) {
      return res.status(error.status).json({ error: error.message, code: error.code })
    }
    console.error('Rate-card image parsing failed:', error)
    return res.status(500).json({ error: 'Could not parse the rate-card image.', code: 'RATE_CARD_PARSE_FAILED' })
  }
})
router.patch('/catalogue/:productId/stock-status', (req, res) => response(res, updateDemoCatalogueStockStatus(req.params.productId, req.body ?? {})))
router.post('/catalogue/bulk-price', (req, res) => response(res, bulkUpdateDemoCataloguePrices(req.body ?? {})))
router.post('/catalogue/schemes', (req, res) => response(res, createDemoCatalogueScheme(req.body ?? {})))
router.delete('/catalogue/schemes/:schemeId', (req, res) => response(res, deleteDemoCatalogueScheme(req.params.schemeId)))
router.get('/suppliers/:supplierSlug/pricing', (req, res) => response(res, getDemoSupplierPricing(req.params.supplierSlug)))
router.patch('/suppliers/:supplierSlug', (req, res) => response(res, updateDemoSupplier(req.params.supplierSlug, req.body ?? {})))
router.patch('/suppliers/:supplierSlug/pricing', (req, res) => response(res, updateDemoSupplierPricing(req.params.supplierSlug, req.body ?? {})))
router.patch('/suppliers/:supplierSlug/profile', (req, res) => response(res, updateDemoSupplierProfile(req.params.supplierSlug, req.body ?? {})))
router.post('/suppliers/:supplierSlug/staff', (req, res) => response(res, addDemoSupplierStaff(req.params.supplierSlug, req.body ?? {})))
router.delete('/suppliers/:supplierSlug/staff/:staffId', (req, res) => response(res, removeDemoSupplierStaff(req.params.supplierSlug, req.params.staffId)))
router.post('/suppliers/:supplierSlug/retailers/import', (req, res) => response(res, importDemoRetailers(req.params.supplierSlug, req.body ?? {})))

export default router
