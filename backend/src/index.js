import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'
import { connectDatabase } from './config/database.js'

const port = Number(process.env.PORT) || 4000

try {
  await connectDatabase(process.env.MONGODB_URI)
  const server = app.listen(port, () => {
    console.info(`OrderBridge API listening on http://localhost:${port}`)
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(async () => {
        await mongoose.disconnect()
        process.exit(0)
      })
    })
  }
} catch (error) {
  console.error('Unable to start OrderBridge API:', error.message)
  process.exitCode = 1
}
