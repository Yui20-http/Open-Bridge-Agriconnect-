import { Router } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { fetchMandiPrices, MandiPriceError } from '../services/mandiPrices.js'

const router = Router()
const allowedCommodities = new Set(['Onion', 'Potato', 'Tomato', 'Rice', 'Wheat', 'Soyabean', 'Turmeric'])

router.get('/mandi', asyncHandler(async (req, res) => {
  const commodity = typeof req.query.commodity === 'string' ? req.query.commodity.trim() : ''
  const district = typeof req.query.district === 'string' ? req.query.district.trim() : ''
  if (commodity && !allowedCommodities.has(commodity)) {
    return res.status(400).json({ error: 'Select a supported commodity.', code: 'INVALID_MANDI_COMMODITY' })
  }
  if (district.length > 60 || /[\u0000-\u001f]/.test(district)) {
    return res.status(400).json({ error: 'Enter a valid Maharashtra district.', code: 'INVALID_MANDI_DISTRICT' })
  }

  try {
    return res.json({ data: await fetchMandiPrices({ commodity, district }) })
  } catch (error) {
    if (error instanceof MandiPriceError) {
      return res.status(error.status).json({ error: error.message, code: error.code })
    }
    throw error
  }
}))

export default router
