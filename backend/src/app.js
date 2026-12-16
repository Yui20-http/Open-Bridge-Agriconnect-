import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import mongoose from 'mongoose'
import apiRouter from './routes/api.js'
import chatRouter from './routes/chat.js'
import integrationsRouter from './routes/integrations.js'
import marketRouter from './routes/market.js'
import demoRouter from './routes/demo.js'

const app = express()
const allowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', ...((process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean))]

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by the API CORS policy.'))
  },
}))
app.use('/api/demo/rfqs', (req, res, next) => {
  if (req.method === 'PATCH' && /\/(?:status|invoice)$/.test(req.path)) {
    return express.json({
      limit: '1mb',
      verify(request, _response, buffer) {
        request.rawBody = Buffer.from(buffer)
      },
    })(req, res, next)
  }
  next()
})
app.use(express.json({
  limit: '256kb',
  verify(req, _res, buffer) {
    req.rawBody = Buffer.from(buffer)
  },
}))
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
}))

app.get('/api/health', (_req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting']
  const database = states[mongoose.connection.readyState] || 'unknown'
  res.json({
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/chat', chatRouter)
app.use('/api/integrations', integrationsRouter)
app.use('/api/market', marketRouter)
app.use('/api/demo', demoRouter)
app.use('/api', apiRouter)
app.use((_req, res) => res.status(404).json({ error: 'API route not found.', code: 'NOT_FOUND' }))
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.', code: 'REQUEST_TOO_LARGE' })
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.', code: 'INVALID_JSON' })
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: 'Request data failed validation.', code: 'VALIDATION_ERROR' })
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 && typeof error.code === 'string') {
    return res.status(error.status).json({ error: error.message, code: error.code })
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: 'A record with those unique fields already exists.', code: 'DUPLICATE_RECORD' })
  }

  console.error('API request failed:', error)
  return res.status(500).json({ error: 'The API could not complete the request.', code: 'INTERNAL_ERROR' })
})

export default app
