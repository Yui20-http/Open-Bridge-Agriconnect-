import { useEffect, useRef, useState } from 'react'
import { Check, Clock3, MessageCircle, Phone, Send, ShieldCheck, Store } from 'lucide-react'
import { PageHeading } from '../components/Shared'
import { apiClient } from '../api/client'
import './Messages.css'

export default function Messages() {
  const [suppliers, setSuppliers] = useState([])
  const [selectedSlug, setSelectedSlug] = useState('')
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [whatsappStatus, setWhatsappStatus] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [whatsappConsent, setWhatsappConsent] = useState(false)
  const bottomRef = useRef(null)
  const selectedSupplier = suppliers.find(supplier => supplier.slug === selectedSlug)

  useEffect(() => {
    let active = true
    Promise.allSettled([apiClient.suppliers.list(), apiClient.integrations.whatsappStatus()])
      .then(([supplierResult, whatsappResult]) => {
        if (!active) return
        if (supplierResult.status === 'fulfilled') {
          setSuppliers(supplierResult.value)
          setSelectedSlug(supplierResult.value[0]?.slug || '')
        } else {
          setError(supplierResult.reason.message)
        }
        if (whatsappResult.status === 'fulfilled') setWhatsappStatus(whatsappResult.value)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedSlug) {
      setMessages([])
      return
    }
    let active = true
    setError('')
    apiClient.chat.list(selectedSlug)
      .then(data => { if (active) setMessages(data) })
      .catch(loadError => { if (active) setError(loadError.message) })
    return () => { active = false }
  }, [selectedSlug])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages])

  async function sendMessage(event) {
    event.preventDefault()
    if (!selectedSupplier || !text.trim() || sending || (whatsappConsent && !whatsappStatus?.configured)) return
    setSending(true)
    setError('')
    try {
      const sent = await apiClient.chat.send(selectedSlug, {
        body: text.trim(),
        channel: whatsappConsent ? 'whatsapp' : 'in_app',
        consent: whatsappConsent,
      })
      setMessages(current => [...current, sent])
      setText('')
      setWhatsappConsent(false)
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setSending(false)
    }
  }

  const callPhone = selectedSupplier?.phone?.replace(/[^\d+]/g, '')

  return <div className="messages-page">
    <PageHeading eyebrow="YOUR NETWORK" title="Messages" description="Keep order conversations alongside your supplier relationships." />
    <div className="messages-layout">
      <aside className="panel conversation-list">
        <div className="messages-list-heading"><div><h2>Suppliers</h2><p>Your existing network</p></div><span className="supplier-count">{suppliers.length}</span></div>
        {loading && <div className="messages-loading" aria-live="polite">Loading your supplier conversations…</div>}
        {!loading && error && <div className="messages-error" role="alert">{error}</div>}
        {!loading && !suppliers.length && <div className="messages-empty"><Store size={20} /><b>No suppliers connected</b><span>Connect your existing suppliers when the backend is available.</span></div>}
        {suppliers.map(supplier => <button key={supplier._id} className={`conversation-option ${selectedSlug === supplier.slug ? 'active' : ''}`} onClick={() => setSelectedSlug(supplier.slug)}>
          <span className={`supplier-dot ${supplier.color}-dot`}>{supplier.initials}</span><span className="conversation-name"><b>{supplier.name}</b><small>{supplier.location}</small></span><span className="conversation-chevron">›</span>
        </button>)}
      </aside>
      <section className="panel conversation-panel" aria-label="Supplier conversation">
        {selectedSupplier ? <>
          <header className="conversation-header">
            <span className={`supplier-dot ${selectedSupplier.color}-dot`}>{selectedSupplier.initials}</span>
            <div className="conversation-header-name"><b>{selectedSupplier.name}</b><small><span className="online-dot" /> Existing supplier · {selectedSupplier.location}</small></div>
            {callPhone ? <a className="icon-button call-supplier" href={`tel:${callPhone}`} aria-label={`Call ${selectedSupplier.name}`} title="Call supplier"><Phone size={17} /></a> : <button className="icon-button call-supplier call-unavailable" disabled aria-label="Supplier phone number unavailable" title="No phone number on file"><Phone size={17} /></button>}
          </header>
          <div className="conversation-notice"><ShieldCheck size={15} /><span>Messages go only to this supplier. You remain in control of every order.</span></div>
          <div className="conversation-history" aria-live="polite">
            {!messages.length && <div className="conversation-empty"><span><MessageCircle size={20} /></span><b>Start a conversation</b><p>Ask about availability, delivery timing, or a quote. No order is placed through chat.</p></div>}
            {messages.map(message => <div key={message._id || message.externalId || `${message.sender}-${message.sentAt}`} className={`message-row ${message.sender === 'retailer' ? 'message-outgoing' : 'message-incoming'}`}>
              <div className="message-bubble"><p>{message.body}</p><small>{message.channel === 'whatsapp' ? 'WhatsApp' : 'In-app'} · <Clock3 size={10} /> {new Date(message.sentAt || message.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}{message.sender === 'retailer' && <Check size={11} />}</small></div>
            </div>)}
            <div ref={bottomRef} />
          </div>
          {error && <div className="messages-error" role="alert">{error}</div>}
          <form className="message-composer" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="supplier-message">Message to {selectedSupplier.name}</label>
            <textarea id="supplier-message" rows="2" maxLength="4000" value={text} onChange={event => setText(event.target.value)} placeholder="Write a message to your supplier…" />
            <div className="composer-footer">
              <div className="channel-control">
                <label className={`whatsapp-consent ${whatsappStatus?.configured ? '' : 'consent-disabled'}`}>
                  <input type="checkbox" checked={whatsappConsent} disabled={!whatsappStatus?.configured} onChange={event => setWhatsappConsent(event.target.checked)} />
                  <span>{whatsappStatus?.configured ? 'I consent to send this message via WhatsApp' : 'WhatsApp not configured'}</span>
                </label>
                {!whatsappStatus?.configured && <small>Set up Meta WhatsApp Cloud API in the backend to enable.</small>}
              </div>
              <button type="submit" className="button button-primary send-message-button" disabled={!text.trim() || sending || (whatsappConsent && !whatsappStatus?.configured)}>{sending ? 'Sending…' : <><Send size={14} /> Send message</>}</button>
            </div>
            {whatsappConsent && <p className="consent-caption" role="status">You consent to send this message to {selectedSupplier.name} via WhatsApp now.</p>}
          </form>
        </> : <div className="messages-empty conversation-unavailable"><MessageCircle size={24} /><b>Connect to your supplier network</b><span>Messages need a connected backend and supplier list.</span></div>}
      </section>
    </div>
  </div>
}
