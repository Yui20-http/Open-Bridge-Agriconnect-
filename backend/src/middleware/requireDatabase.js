import mongoose from 'mongoose'

export function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'MongoDB is not connected. Configure MONGODB_URI and restart the API.',
      code: 'DATABASE_UNAVAILABLE',
    })
  }
  return next()
}
