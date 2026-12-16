import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'

export function useDemoState(interval = 6000) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const data = await apiClient.demo.bootstrap()
      setState(data)
      setError('')
    } catch (loadError) {
      setError(loadError.message)
    }
  }, [])

  useEffect(() => {
    refresh()
    if (!interval) return undefined
    const timer = window.setInterval(refresh, interval)
    return () => window.clearInterval(timer)
  }, [interval, refresh])

  return { state, error, refresh }
}
