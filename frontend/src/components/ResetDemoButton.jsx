import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { apiClient } from '../api/client'
import './ResetDemoButton.css'

export default function ResetDemoButton({ compact = false }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function reset() {
    if (!confirming) {
      setConfirming(true)
      setError('')
      return
    }
    setBusy(true)
    try {
      await apiClient.demo.reset()
      window.location.reload()
    } catch (resetError) {
      setError(resetError.message)
      setBusy(false)
      setConfirming(false)
    }
  }

  return <span className="reset-demo-wrap">
    <button className={`reset-demo-button ${compact ? 'compact' : ''}`} onClick={reset} disabled={busy}>
      <RotateCcw size={13} /> {busy ? 'Resetting…' : confirming ? 'Confirm reset' : 'Reset demo'}
    </button>
    {confirming && !busy && <button className="reset-cancel-button" onClick={() => setConfirming(false)}>Cancel</button>}
    {error && <span className="reset-demo-error" role="alert">{error}</span>}
  </span>
}
