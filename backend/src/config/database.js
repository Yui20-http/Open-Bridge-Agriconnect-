import mongoose from 'mongoose'

export async function connectDatabase(uri) {
  if (!uri) {
    console.warn('MONGODB_URI is not configured. API data endpoints will return 503.')
    return false
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  })

  console.info(`MongoDB connected: ${mongoose.connection.name}`)
  return true
}
