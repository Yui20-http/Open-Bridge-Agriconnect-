import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, BadgeCheck, Boxes, ChartNoAxesCombined, Check, Clock3, Copy, Info, MapPin, PackageCheck, RefreshCw, Sparkles, Store, WalletCards } from 'lucide-react'
import { formatINR } from '../data/mockData'
import SupplierKhata from '../components/SupplierKhata'
import { apiClient } from '../api/client'
import './SupplierMarket.css'

export default function SupplierMarket({ catalogue, supplier, order, refresh, onError, onNotice, onOpenCatalogue }) {
  const [notice, setNotice] = useState('')
  const [commodity, setCommodity] = useState('Onion')
  const [district, setDistrict] = useState('')
  const [districtQuery, setDistrictQuery] = useState('')
  const [mandiPrices, setMandiPrices] = useState(null)
  const [mandiError, setMandiError] = useState('')
  const [mandiLoading, setMandiLoading] = useState(false)
  const [selectedRetailers, setSelectedRetailers] = useState([])
  const [schemeMessage, setSchemeMessage] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [mandiRefresh, setMandiRefresh] = useState(0)
  const stockWatch = catalogue.filter(product => !product.inStock || product.stock < 35)
  const activeForSupplier = order?.chosenSupplier?.slug === supplier?.slug
  const selectedQuote = order?.quotes?.find(quote => quote.id === supplier?.slug)
  const liveBalance = activeForSupplier && order.payment?.paidAmount != null
    ? Math.max(0, (selectedQuote?.total || 0) - order.payment.paidAmount)
    : null
  const quoteSent = Boolean(order?.quotes?.some(quote => quote.id === supplier?.slug && quote.confirmed))
  const retailerContacts = supplier?.retailers || []
  const linkedRetailerId = order?.retailerIds?.[supplier?.slug]
  const linkedRetailer = retailerContacts.find(retailer => retailer.id === linkedRetailerId)
  const linkedOrder = Boolean(linkedRetailer && order?.supplierSlugs?.includes(supplier?.slug))
  const isApprovedOrder = linkedOrder && activeForSupplier
  const orderTotal = isApprovedOrder && Number.isFinite(Number(selectedQuote?.total)) ? Number(selectedQuote.total) : null
  const outstanding = orderTotal === null ? null : Math.max(0, orderTotal - Number(order?.payment?.paidAmount || 0))
  const freshestArrival = useMemo(() => (mandiPrices?.records || []).reduce((latest, record) =>
    !latest || arrivalDateValue(record.arrivalDate) > arrivalDateValue(latest) ? record.arrivalDate : latest, ''), [mandiPrices])
  const freshMandiRecords = (mandiPrices?.records || []).filter(record => record.arrivalDate === freshestArrival)

  useEffect(() => {
    let active = true
    setMandiLoading(true)
    setMandiError('')
    apiClient.market.mandiPrices({ commodity, district }).then(data => {
      if (active) setMandiPrices(data)
    }).catch(error => {
      if (active) {
        setMandiPrices(null)
        setMandiError(error.message)
      }
    }).finally(() => {
      if (active) setMandiLoading(false)
    })
    return () => { active = false }
  }, [commodity, district, mandiRefresh])

  function toggleRetailer(id) {
    setSelectedRetailers(current => current.includes(id)
      ? current.filter(retailerId => retailerId !== id)
      : [...current, id])
  }

  async function copySupplierInvite() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/connect/${encodeURIComponent(supplier.slug)}`)
      setInviteCopied(true)
      setNotice('Supplier connection link copied. Referral rewards are not active in this prototype.')
    } catch {
      setNotice('Clipboard access is unavailable. Use the supplier invite in Get started instead.')
    }
  }

  function submitDistrict(event) {
    event.preventDefault()
    setDistrict(districtQuery.trim())
  }

  const whatsappDrafts = selectedRetailers
    .map(id => retailerContacts.find(retailer => retailer.id === id))
    .filter(retailer => retailer?.phone && schemeMessage.trim())

  return <section className="supplier-market" aria-labelledby="supplier-market-title">
    <header className="supplier-market-heading">
      <div><span className="eyebrow"><ChartNoAxesCombined size={13} /> MARKET &amp; GROWTH</span><h2 id="supplier-market-title">Make your next move with confidence.</h2><p>Local reference prices, demand signals, and tools to manage existing and potential retailer relationships.</p></div>
      <span className="supplier-market-sample"><MapPin size={14} /> Supplier workspace</span>
    </header>
    {notice && <p className="market-action-notice" role="status"><Check size={14} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></p>}

    <div className="supplier-market-metrics" aria-label="Current supplier activity">
      <Metric icon={PackageCheck} label="Approved orders" value={activeForSupplier ? '1' : '0'} detail="Current shared order" tone="indigo" />
      <Metric icon={BadgeCheck} label="Quote sent" value={quoteSent ? 'Yes' : 'No'} detail="Current RFQ" tone="green" />
      <Metric icon={Store} label="Retailer contacts" value={retailerContacts.length} detail="Saved in your workspace" tone="orange" />
      <Metric icon={WalletCards} label="Open receivables" value={liveBalance == null ? '—' : formatINR(liveBalance)} detail={liveBalance == null ? 'No payment entry yet' : 'Current approved order'} tone="purple" />
    </div>

    <div className="supplier-market-grid supplier-market-top-grid">
      <section className="supplier-market-card supplier-market-prices">
        <div className="supplier-market-card-heading"><div><span className="eyebrow">DAILY MARKET REFERENCE</span><h3>Mandi prices · Maharashtra</h3><p>Latest reported wholesale rates to help you assess commodity values.</p></div><span className="market-demo-tag"><Info size={12} /> Government data</span></div>
        <div className="mandi-filters">
          <label>Commodity<select value={commodity} onChange={event => setCommodity(event.target.value)}><option>Onion</option><option>Potato</option><option>Tomato</option><option>Rice</option><option>Wheat</option><option>Soyabean</option><option>Turmeric</option></select></label>
          <form onSubmit={submitDistrict}><label htmlFor="mandi-district">District (optional)</label><div><input id="mandi-district" value={districtQuery} onChange={event => setDistrictQuery(event.target.value)} placeholder="e.g. Mumbai" maxLength={60} /><button className="button button-secondary" type="submit">Apply</button></div></form>
          <button className="mandi-refresh" type="button" onClick={() => setMandiRefresh(current => current + 1)} aria-label="Refresh mandi prices" disabled={mandiLoading}><RefreshCw size={15} /></button>
        </div>
        {mandiLoading && <p className="mandi-status" role="status">Loading latest reported mandi prices…</p>}
        {mandiError && <p className="mandi-error" role="alert">{mandiError}</p>}
        {!mandiLoading && !mandiError && !freshMandiRecords.length && <div className="market-empty-relations">No reported prices are available for this selection yet. Try another commodity or district.</div>}
        {!!freshMandiRecords.length && <>
          <p className="mandi-arrival-date"><Clock3 size={13} /> Latest arrival date: <b>{formatMandiDate(freshestArrival)}</b>{district ? ` · ${district}` : ' · Maharashtra'}</p>
          <div className="mandi-table-wrap"><table className="mandi-table"><thead><tr><th>Market</th><th>Min / quintal</th><th>Modal / quintal</th><th>Max / quintal</th></tr></thead><tbody>
            {freshMandiRecords.map((record, index) => <tr key={`${record.market}-${record.variety}-${index}`}><td><b>{record.market}</b><small>{record.district}{record.variety ? ` · ${record.variety}` : ''}</small></td><td>{formatINR(record.minPrice)}</td><td><strong>{formatINR(record.modalPrice)}</strong></td><td>{formatINR(record.maxPrice)}</td></tr>)}
          </tbody></table></div>
        </>}
        <p className="market-disclaimer"><Info size={13} /> Source: {mandiPrices?.source || 'AGMARKNET · data.gov.in'}. Arrival rates can be delayed; compare with supplier quotes. This never updates your catalogue prices.</p>
      </section>

      <section className="supplier-market-card supplier-demand-card">
        <div className="supplier-market-card-heading"><div><span className="eyebrow">DEMAND SIGNALS</span><h3>Product demand</h3><p>Based on your own order history when available.</p></div></div>
        <div className="fast-mover-list">
          <div className="market-empty-relations">Demand signals will appear after your workspace has order history.</div>
        </div>
        <div className="demand-tip"><Sparkles size={15} /><span><b>Keep your prices yours.</b> OrderBridge never changes supplier prices.</span></div>
      </section>
    </div>

    <section className="supplier-market-card buyer-opportunities">
      <div className="supplier-market-card-heading"><div><span className="eyebrow">YOUR CUSTOMER NETWORK</span><h3>Retailer relationships</h3><p>Private contacts you imported, with order figures only when a retailer is linked to the current RFQ.</p></div><span className="opportunity-count">{retailerContacts.length} contacts</span></div>
      <div className="relationship-summary">
        <article><span>Retailers in your list</span><b>{retailerContacts.length}</b></article>
        <article><span>Linked current order</span><b>{isApprovedOrder ? formatINR(orderTotal) : '—'}</b></article>
        <article><span>Outstanding on linked order</span><b>{outstanding === null ? '—' : formatINR(outstanding)}</b></article>
        <article><span>Reliability score</span><b>Needs history</b></article>
      </div>
      {retailerContacts.length ? <div className="relationship-table-wrap"><table className="relationship-table"><thead><tr><th>Retailer</th><th>Orders</th><th>Average order</th><th>Last order</th><th>Outstanding</th><th>Reliability</th></tr></thead><tbody>
        {retailerContacts.map((retailer, index) => {
          const currentRetailer = retailer.id === linkedRetailerId
          return <tr key={retailer.id}><td><b>Retailer {index + 1}</b><small>{maskPhone(retailer.phone)}</small></td><td>{currentRetailer && isApprovedOrder ? '1' : '—'}</td><td>{currentRetailer && orderTotal !== null ? formatINR(orderTotal) : '—'}</td><td>{currentRetailer && isApprovedOrder ? formatMandiDate(order.createdAt) : '—'}</td><td>{currentRetailer && outstanding !== null ? formatINR(outstanding) : '—'}</td><td><span className="relationship-insufficient">Not enough data</span></td></tr>
        })}
      </tbody></table></div> : <div className="market-empty-relations">No retailers have been imported yet. Add existing customers from <b>Get started</b>; names and order history will appear only when your workflow has that information.</div>}
      <div className="relationship-insights">
        <article><span className="supplier-market-heading-icon"><Sparkles size={16} /></span><div><b>Reorder suggestions</b><p>{linkedOrder ? `Current RFQ includes ${(order.items || []).map(item => `${item.brand} ${item.product}`).join(', ')}. More order history is needed before recurring reorder suggestions are reliable.` : 'Suggestions appear when repeat order history is available; none are inferred from sample data.'}</p></div></article>
        <article><span className="supplier-market-heading-icon"><MapPin size={16} /></span><div><b>New customers near your service area</b><p>{supplier?.profile?.pincodes?.length ? `Your service pincodes: ${supplier.profile.pincodes.join(', ')}. Quote-request discovery is not connected yet.` : 'Set service pincodes in Get started. Only opted-in quote requests should be shown here.'}</p></div></article>
      </div>
      <div className="relationship-actions">
        <div className="relationship-broadcast">
          <div><b>Share a scheme on WhatsApp</b><small>Use only opted-in contacts. Select recipients, review each draft, and tap Send in WhatsApp.</small></div>
          {retailerContacts.length > 0 && <div className="relationship-recipient-list">{retailerContacts.map((retailer, index) => <label key={retailer.id}><input type="checkbox" checked={selectedRetailers.includes(retailer.id)} onChange={() => toggleRetailer(retailer.id)} />Retailer {index + 1} · {maskPhone(retailer.phone)}</label>)}</div>}
          <label className="relationship-message-label">Scheme message<textarea value={schemeMessage} onChange={event => setSchemeMessage(event.target.value)} maxLength={500} placeholder="Write the scheme and its dates, for example: 5% off on selected items until Friday." /></label>
          {whatsappDrafts.length > 0 && <div className="relationship-wa-links" role="status">{whatsappDrafts.map(retailer => <a key={retailer.id} href={`https://wa.me/${retailer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(schemeMessage.trim())}`} target="_blank" rel="noreferrer">Open WhatsApp draft for retailer {retailerContacts.findIndex(item => item.id === retailer.id) + 1} <ArrowRight size={13} /></a>)}</div>}
          {!retailerContacts.length && <small className="relationship-note">Import opted-in retailers before preparing WhatsApp drafts.</small>}
        </div>
        <div className="relationship-referral">
          <div><b>Retailer connection link</b><small>Invite an existing retailer to connect with this supplier.</small></div>
          <button type="button" className="button button-secondary" onClick={copySupplierInvite}><Copy size={14} />{inviteCopied ? 'Copied' : 'Copy invite link'}</button>
          <p>Free-month referral rewards are not activated because this prototype has no subscriptions or billing.</p>
        </div>
      </div>
    </section>

    <div className="supplier-market-grid supplier-market-bottom-grid">
      <section className="supplier-market-card retailer-accounts-card">
        <div className="supplier-market-card-heading"><div><span className="eyebrow">CUSTOMER RELATIONSHIPS</span><h3>Retailers you know</h3><p>Contacts you have added to this supplier workspace.</p></div><span className="supplier-market-heading-icon"><Store size={16} /></span></div>
        <div className="retailer-account-list">
          {retailerContacts.map((retailer, index) => <article className="retailer-account-row" key={retailer.id}><span className="retailer-account-avatar">{index + 1}</span><div className="retailer-account-name"><b>Retailer contact {index + 1}</b><small><MapPin size={11} />Added {retailer.importedAt ? new Date(retailer.importedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'to your workspace'}</small></div><span className="retailer-account-value">Contact saved</span><ArrowRight className="retailer-account-arrow" size={15} /></article>)}
          {!retailerContacts.length && <div className="market-empty-relations">No retailer contacts yet. Add your existing retailers during onboarding to see them here.</div>}
        </div>
        <p className="market-disclaimer"><Info size={13} /> Only contacts added to this supplier workspace are shown; order history is not available yet.</p>
      </section>

      <section className="supplier-market-card stock-watch-card">
        <div className="supplier-market-card-heading"><div><span className="eyebrow">CATALOGUE HEALTH</span><h3>Stock to keep an eye on</h3><p>From {supplier?.name || 'your'} sample catalogue.</p></div><span className="supplier-market-heading-icon"><Boxes size={16} /></span></div>
        {stockWatch.length ? <div className="stock-watch-list">{stockWatch.slice(0, 4).map(product => <article className="stock-watch-row" key={product.id}><span className={`stock-watch-mark ${product.inStock ? 'low' : 'out'}`}><Boxes size={14} /></span><div><b>{product.brand} {product.product}</b><small>{product.pack}</small></div><span className={`stock-watch-level ${product.inStock ? 'low' : 'out'}`}>{product.inStock ? `${product.stock} units` : 'Out of stock'}</span></article>)}</div> : <div className="market-no-stock-alert"><Check size={16} />No low-stock demo items right now.</div>}
        <button className="button button-secondary market-catalogue-link" onClick={onOpenCatalogue}>Manage catalogue <ArrowRight size={14} /></button>
        <p className="market-disclaimer"><Info size={13} /> This list reflects only products and stock you add to your catalogue.</p>
      </section>
    </div>

    <SupplierKhata order={order} supplier={supplier} refresh={refresh} onError={onError} onNotice={onNotice} />
  </section>
}

function Metric({ icon: Icon, label, value, detail, tone }) {
  return <article className={`market-metric market-metric-${tone}`}><span className="market-metric-icon"><Icon size={17} /></span><span className="market-metric-copy"><small>{label}</small><b>{value}</b><span>{detail}</span></span><ArrowUpRight className="market-metric-trend" size={15} /></article>
}

function formatMandiDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const date = match ? new Date(`${match[3]}-${match[2]}-${match[1]}T00:00:00`) : new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function arrivalDateValue(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const date = match ? `${match[3]}-${match[2]}-${match[1]}` : value
  const timestamp = Date.parse(date)
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function maskPhone(phone = '') {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 4 ? `••••• ${digits.slice(-4)}` : 'Phone not available'
}
