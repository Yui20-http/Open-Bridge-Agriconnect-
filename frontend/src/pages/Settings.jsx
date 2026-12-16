import { useEffect, useState } from 'react'
import { AlertCircle, BellRing, Check, CheckCircle2, Clock3, Database, MessageCircle, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiClient } from '../api/client'
import './Settings.css'

export default function Settings() {
  const [connection, setConnection] = useState({ state: 'idle' })
  const [integrations, setIntegrations] = useState({ state: 'idle' })
  const [followups, setFollowups] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [followupState, setFollowupState] = useState('loading')
  const [followupError, setFollowupError] = useState('')
  const [followupNotice, setFollowupNotice] = useState('')
  const [savingFollowups, setSavingFollowups] = useState(false)
  const [approvingId, setApprovingId] = useState('')

  async function loadFollowups() {
    try {
      const [settings, drafts] = await Promise.all([apiClient.demo.followupSettings(), apiClient.demo.followups()])
      setFollowups(settings)
      setDrafts(drafts)
      setFollowupState('ready')
      setFollowupError('')
    } catch (error) {
      setFollowupError(error.message)
      setFollowupState('error')
    }
  }

  useEffect(() => { loadFollowups() }, [])

  function updateRule(key, value) {
    setFollowups(current => ({ ...current, enabled: { ...current.enabled, [key]: value } }))
    setFollowupNotice('')
  }

  async function saveFollowups(event) {
    event.preventDefault()
    setSavingFollowups(true)
    setFollowupError('')
    setFollowupNotice('')
    try {
      const saved = await apiClient.demo.updateFollowupSettings(followups)
      setFollowups(saved)
      const refreshedDrafts = await apiClient.demo.followups()
      setDrafts(refreshedDrafts)
      setFollowupNotice('Follow-up rules saved.')
    } catch (error) {
      setFollowupError(error.message)
    } finally {
      setSavingFollowups(false)
    }
  }

  async function approveReorder(draft) {
    setApprovingId(draft.id)
    setFollowupError('')
    setFollowupNotice('')
    try {
      await apiClient.demo.approveFollowup(draft.id, draft.message)
      await loadFollowups()
      setFollowupNotice('Approved in the prototype. No external message was sent.')
    } catch (error) {
      setFollowupError(error.message)
    } finally {
      setApprovingId('')
    }
  }

  async function checkConnection() {
    setConnection({ state: 'checking' })
    try {
      const health = await apiClient.health()
      setConnection({ state: health.database === 'connected' ? 'connected' : 'degraded', database: health.database })
    } catch (error) {
      setConnection({ state: 'error', message: error.message })
    }
  }

  async function checkIntegrations() {
    setIntegrations({ state: 'checking' })
    const [ai, whatsapp] = await Promise.allSettled([
      apiClient.ai.status(),
      apiClient.integrations.whatsappStatus(),
    ])
    if (ai.status === 'rejected' || whatsapp.status === 'rejected') {
      setIntegrations({
        state: 'error',
        message: ai.status === 'rejected' ? ai.reason.message : whatsapp.reason.message,
      })
      return
    }
    setIntegrations({ state: 'ready', ai: ai.value, whatsapp: whatsapp.value })
  }

  return <div className="settings-page">
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE</div><h1>Settings</h1><p>Configure follow-ups and prototype connections.</p></div></div>
    <section className="panel followup-settings-panel">
      <div className="backend-panel-heading"><span className="backend-icon"><BellRing size={19} /></span><div><h2>Follow-ups &amp; reminders</h2><p>Prepare timely prompts around quotes and orders, with quiet hours and a daily cap.</p></div></div>
      {followupState === 'loading' && <p className="integration-check-hint">Loading reminder preferences…</p>}
      {followupState === 'error' && <p className="integration-check-error" role="alert">{followupError}</p>}
      {followups && <form className="followup-form" onSubmit={saveFollowups}>
        <div className="followup-rule-list">
          {[
            ['quoteDeadline', 'Quote deadline reminders', 'Nudge a supplier before an unanswered quote request expires.'],
            ['stockConfirmation', 'Stock confirmation after approval', 'Remind the selected supplier to confirm stock and fulfilment.'],
            ['overdueDispatch', 'Overdue dispatch alerts', 'Alert the supplier when the quoted delivery time passes without dispatch.'],
            ['reorderDue', 'Retailer reorder-due message', 'Create a message draft in your shop’s name. You review and approve it first.'],
          ].map(([key, title, description]) => <label className="followup-rule" key={key}><input type="checkbox" checked={followups.enabled[key]} onChange={event => updateRule(key, event.target.checked)} /><span><b>{title}</b><small>{description}</small></span></label>)}
        </div>
        <div className="followup-options">
          <label>Quiet hours start<input required type="time" value={followups.quietHours.start} onChange={event => setFollowups(current => ({ ...current, quietHours: { ...current.quietHours, start: event.target.value } }))} /><small>India time · default 9:00 pm</small></label>
          <label>Quiet hours end<input required type="time" value={followups.quietHours.end} onChange={event => setFollowups(current => ({ ...current, quietHours: { ...current.quietHours, end: event.target.value } }))} /><small>India time · default 8:00 am</small></label>
          <label>Maximum reminders per day<input required type="number" min="1" max="20" step="1" value={followups.dailyMessageCap} onChange={event => setFollowups(current => ({ ...current, dailyMessageCap: Number(event.target.value) }))} /><small>Applies to automated follow-up messages.</small></label>
          {followups.enabled.reorderDue && <label>Reorder interval (days)<input required type="number" min="1" max="365" step="1" value={followups.reorderIntervalDays} onChange={event => setFollowups(current => ({ ...current, reorderIntervalDays: event.target.value === '' ? '' : Number(event.target.value) }))} /><small>Measured from your last recorded delivery or receipt.</small></label>}
        </div>
        {followupError && followupState === 'ready' && <p className="integration-check-error" role="alert">{followupError}</p>}
        {followupNotice && <p className="followup-save-notice" role="status"><Check size={14} />{followupNotice}</p>}
        <button className="button button-primary backend-check-button" type="submit" disabled={savingFollowups || followupState !== 'ready'}>{savingFollowups ? 'Saving…' : 'Save follow-up rules'}</button>
      </form>}
      <div className="followup-safety"><Clock3 size={15} /><span>Scheduled reminders observe your quiet hours and daily cap. Reorder messages always require your approval. This prototype records approvals but does not send external messages.</span></div>
      {drafts.filter(draft => draft.status === 'pending_approval').length > 0 && <div className="followup-drafts"><h3>Reorder message drafts</h3>{drafts.filter(draft => draft.status === 'pending_approval').map(draft => <article className="followup-draft" key={draft.id}><b>{draft.title}</b><label>Message preview<textarea rows="3" maxLength="500" value={draft.message} onChange={event => setDrafts(current => current.map(item => item.id === draft.id ? { ...item, message: event.target.value } : item))} /></label><button className="button button-secondary" disabled={approvingId === draft.id} onClick={() => approveReorder(draft)}>{approvingId === draft.id ? 'Saving approval…' : 'Approve draft'}</button></article>)}</div>}
    </section>
    <section className="panel backend-panel">
      <div className="backend-panel-heading"><span className="backend-icon"><Database size={19} /></span><div><h2>Backend connection</h2><p>Check whether the Express API and MongoDB are reachable.</p></div></div>
      <div className={`backend-status backend-${connection.state}`} aria-live="polite">
        {connection.state === 'connected' && <><CheckCircle2 size={17} /><span><b>Connected</b><small>Express API is running and MongoDB is connected.</small></span></>}
        {connection.state === 'degraded' && <><AlertCircle size={17} /><span><b>API reachable · database {connection.database}</b><small>Configure a valid MONGODB_URI and restart the API before using data endpoints.</small></span></>}
        {connection.state === 'error' && <><AlertCircle size={17} /><span><b>Could not reach the API</b><small>{connection.message} Start the backend with <code>npm run server</code>.</small></span></>}
        {connection.state === 'idle' && <><ShieldAlert size={17} /><span><b>Not checked</b><small>Prototype data is held in backend memory until it restarts.</small></span></>}
        {connection.state === 'checking' && <><RefreshCw className="backend-spinning" size={17} /><span><b>Checking connection…</b><small>Requesting the API health endpoint.</small></span></>}
      </div>
      <button className="button button-secondary backend-check-button" onClick={checkConnection} disabled={connection.state === 'checking'}><RefreshCw size={15} /> Check backend connection</button>
    </section>
    <section className="panel backend-panel integration-settings">
      <div className="backend-panel-heading"><span className="backend-icon"><Sparkles size={19} /></span><div><h2>AI and messaging</h2><p>Check whether optional Phase 2 integrations are configured.</p></div></div>
      {integrations.state === 'idle' && <p className="integration-check-hint">Integration credentials are only stored by the backend, never in the browser.</p>}
      {integrations.state === 'checking' && <p className="integration-check-hint">Checking integration configuration…</p>}
      {integrations.state === 'error' && <p className="integration-check-error" role="alert">{integrations.message}</p>}
      {integrations.state === 'ready' && <div className="integration-status-list">
        <div><Sparkles size={16} /><span><b>OpenAI order drafting</b><small>{integrations.ai.configured ? `Ready · ${integrations.ai.model}` : 'Not configured · add OPENAI_API_KEY to backend/.env'}</small></span><i className={integrations.ai.configured ? 'integration-on' : ''}>{integrations.ai.configured ? 'Ready' : 'Setup needed'}</i></div>
        <div><MessageCircle size={16} /><span><b>WhatsApp messaging</b><small>{integrations.whatsapp.configured ? 'Sender configured' : 'Not configured · Meta Cloud API credentials required'}{integrations.whatsapp.webhookConfigured ? ' · webhook ready' : ''}</small></span><i className={integrations.whatsapp.configured ? 'integration-on' : ''}>{integrations.whatsapp.configured ? 'Ready' : 'Setup needed'}</i></div>
      </div>}
      <button className="button button-secondary backend-check-button" onClick={checkIntegrations} disabled={integrations.state === 'checking'}><RefreshCw size={15} /> Check integration setup</button>
    </section>
    <section className="backend-safety"><ShieldAlert size={17} /><div><b>Development foundation only</b><p>This backend currently has no authentication or role-based access. Keep it private during development; do not expose it to real retailer or supplier data until auth and authorization are implemented.</p></div></section>
    <div className="settings-back"><Link to="/app" className="button button-quiet">Back to dashboard</Link></div>
  </div>
}
