import { useEffect, useMemo, useState } from 'react'
import { Activity, Archive, Building2, Check, CloudOff, Download, FileSpreadsheet, Globe2, Package, Plus, Server, Warehouse } from 'lucide-react'
import { PageHeading } from '../components/Shared'
import { useLocale } from '../i18n/LocaleContext'
import { apiClient } from '../api/client'
import { formatINR } from '../data/mockData'
import { useDemoState } from '../hooks/useDemoState'
import './Platform.css'

const csvCell = value => {
  let text = String(value ?? '')
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function download(contents, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const xmlEscape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
const dateLabel = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function Platform() {
  const { state, error: stateError, refresh } = useDemoState(0)
  const { locale, setLocale } = useLocale()
  const [online, setOnline] = useState(navigator.onLine)
  const [catalogue, setCatalogue] = useState([])
  const [catalogueState, setCatalogueState] = useState('idle')
  const [catalogueCached, setCatalogueCached] = useState(false)
  const [catalogueCacheFailed, setCatalogueCacheFailed] = useState(false)
  const [integration, setIntegration] = useState(null)
  const [branchName, setBranchName] = useState('')
  const [branchAddress, setBranchAddress] = useState('')
  const [branchPincode, setBranchPincode] = useState('')
  const [warehouseBranch, setWarehouseBranch] = useState('')
  const [warehouseName, setWarehouseName] = useState('')
  const [warehouseAddress, setWarehouseAddress] = useState('')
  const [ledgerName, setLedgerName] = useState('')
  const [purchaseLedger, setPurchaseLedger] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const order = state?.order
  const branches = state?.branches || []
  const auditTrail = state?.auditTrail || []
  const quote = useMemo(() => order?.quotes?.find(item => item.id === order?.chosenSupplier?.slug), [order])
  const exportableOrder = Boolean(order?.reference && order?.chosenSupplier && quote)
  const canExportTally = exportableOrder && ledgerName.trim() && purchaseLedger.trim() &&
    ledgerName.trim().toLowerCase() !== purchaseLedger.trim().toLowerCase()

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    apiClient.integrations.erpStatus().then(setIntegration).catch(error => {
      setIntegration({ error: error.message })
    })
    return () => {
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
    }
  }, [])

  async function loadCatalogue() {
    setCatalogueState('loading')
    setError('')
    try {
      if ('serviceWorker' in navigator) await navigator.serviceWorker.ready
      const result = await apiClient.demo.offlineCatalogue()
      setCatalogue(result.products || [])
      setCatalogueCached(result.fromCache)
      setCatalogueCacheFailed(result.cacheStoreFailed)
      setCatalogueState('ready')
    } catch (loadError) {
      setCatalogueState('error')
      setError(loadError.message)
    }
  }

  async function createBranch(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await apiClient.demo.createBranch({ name: branchName, address: branchAddress, pincode: branchPincode })
      await refresh()
      setBranchName('')
      setBranchAddress('')
      setBranchPincode('')
      setNotice(`${result.branch.name} added. You can now assign new RFQs to it.`)
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setSaving(false)
    }
  }

  async function createWarehouse(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await apiClient.demo.createWarehouse(warehouseBranch, { name: warehouseName, address: warehouseAddress })
      await refresh()
      setWarehouseName('')
      setWarehouseAddress('')
      setNotice(`${result.warehouse.name} added to the selected branch.`)
    } catch (actionError) {
      setError(actionError.message)
    } finally {
      setSaving(false)
    }
  }

  function exportOrderCsv() {
    if (!exportableOrder) return
    const headers = ['Order reference', 'Status', 'Supplier', 'Supplier invoice', 'Invoice date', 'Branch', 'Warehouse', 'Product', 'Pack', 'Quantity', 'Unit', 'Unit price INR', 'Line total INR', 'Order total INR']
    const rows = order.items.map((item, index) => [
      order.reference, order.status, order.chosenSupplier.name, order.invoice?.invoiceNumber || '',
      order.invoice?.invoiceDate || '', order.branchName || '', order.warehouseName || '',
      `${item.brand} ${item.product}`, item.pack, item.quantity, item.unit,
      quote.prices[index], quote.prices[index] * item.quantity, index === 0 ? quote.total : '',
    ])
    download([headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n'), 'orderbridge-purchase-register.csv', 'text/csv;charset=utf-8')
  }

  function exportCatalogueCsv() {
    if (!catalogue.length) return
    const headers = ['SKU', 'Brand', 'Product', 'Pack', 'Unit', 'Category', 'Stock', 'Stock status', 'Unit price INR']
    const rows = catalogue.map(product => [product.id, product.brand, product.product, product.pack, product.unit, product.category, product.stock, product.stockStatus, product.price])
    download([headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n'), 'orderbridge-catalogue.csv', 'text/csv;charset=utf-8')
  }

  function exportAuditCsv() {
    const headers = ['Timestamp', 'Actor', 'Action', 'Entity', 'Entity ID', 'Details']
    const rows = auditTrail.map(event => [event.at, event.actor, event.action, event.entity, event.entityId, JSON.stringify(event.details)])
    download([headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n'), 'orderbridge-audit-trail.csv', 'text/csv;charset=utf-8')
  }

  function exportTallyXml() {
    if (!exportableOrder || !ledgerName.trim() || !purchaseLedger.trim()) return
    const orderDate = order.invoice?.invoiceDate || order.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10)
    const tallyDate = orderDate.replaceAll('-', '')
    const total = Number(quote.total).toFixed(2)
    const voucher = order.invoice?.invoiceNumber || order.reference
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY></SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC>
    <REQUESTDATA><TALLYMESSAGE xmlns:UDF="TallyUDF">
      <VOUCHER VCHTYPE="Purchase" ACTION="Create" OBJVIEW="Invoice Voucher View">
        <DATE>${xmlEscape(tallyDate)}</DATE><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME><VOUCHERNUMBER>${xmlEscape(voucher)}</VOUCHERNUMBER>
        <PARTYLEDGERNAME>${xmlEscape(ledgerName.trim())}</PARTYLEDGERNAME><PERSISTEDVIEW>Invoice Voucher View</PERSISTEDVIEW><ISINVOICE>Yes</ISINVOICE>
        <LEDGERENTRIES.LIST><LEDGERNAME>${xmlEscape(ledgerName.trim())}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${total}</AMOUNT></LEDGERENTRIES.LIST>
        <LEDGERENTRIES.LIST><LEDGERNAME>${xmlEscape(purchaseLedger.trim())}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${total}</AMOUNT></LEDGERENTRIES.LIST>
      </VOUCHER>
    </TALLYMESSAGE></REQUESTDATA>
  </IMPORTDATA></BODY>
</ENVELOPE>`
    download(xml, `${order.reference}-tally-purchase.xml`, 'application/xml;charset=utf-8')
  }

  return <div className="platform-page">
    <PageHeading eyebrow="PLATFORM &amp; INTEGRATIONS" title="Built for the way your business works" description="Export your records, organize locations, connect supplier systems, and keep a change history." />
    {error && <p className="platform-message platform-error" role="alert">{error}</p>}
    {stateError && <p className="platform-message platform-error" role="alert">Workspace data unavailable: {stateError}</p>}
    {notice && <p className="platform-message platform-notice" role="status"><Check size={15} />{notice}</p>}

    <section className="platform-section">
      <div className="platform-section-heading"><span><FileSpreadsheet size={18} /></span><div><h2>Exports &amp; accounting</h2><p>Download workspace records for Excel, CSV, or Tally import.</p></div></div>
      <div className="platform-export-grid">
        <article className="platform-card"><div className="platform-card-title"><Download size={17} /><h3>Purchase register</h3></div><p>Excel-compatible CSV for the current approved order, with line quantities, quoted prices, and location.</p><button className="button button-secondary" disabled={!exportableOrder} onClick={exportOrderCsv}>Export order CSV</button>{!exportableOrder && <small>An approved order is needed before exporting.</small>}</article>
        <article className="platform-card"><div className="platform-card-title"><Package size={17} /><h3>Catalogue</h3></div><p>CSV inventory sheet with product, stock, price, and category columns.</p><button className="button button-secondary" disabled={!catalogue.length} onClick={exportCatalogueCsv}>Export catalogue CSV</button><small>{catalogue.length ? `${catalogue.length} cached catalogue items` : 'Load the catalogue below first.'}</small></article>
        <article className="platform-card"><div className="platform-card-title"><Archive size={17} /><h3>Tally purchase voucher</h3></div><p>Generate a basic Tally XML purchase voucher for the current approved order. Confirm ledgers and tax treatment in Tally before import.</p>
          <label>Supplier / party ledger<input value={ledgerName} maxLength={120} onChange={event => setLedgerName(event.target.value)} placeholder={order?.chosenSupplier?.name || 'Exact ledger name in Tally'} /></label>
          <label>Purchase ledger<input value={purchaseLedger} maxLength={120} onChange={event => setPurchaseLedger(event.target.value)} placeholder="Exact purchase ledger name in Tally" /></label>
          {ledgerName.trim() && purchaseLedger.trim() && ledgerName.trim().toLowerCase() === purchaseLedger.trim().toLowerCase() && <small role="alert">Use two different ledger names for the party and purchase account.</small>}
          <button className="button button-secondary" disabled={!canExportTally} onClick={exportTallyXml}>Export Tally XML</button>
        </article>
      </div>
      <p className="platform-footnote">Exports include only records already entered in this in-memory prototype. CSV values are escaped against spreadsheet formula injection. No accounting records are transmitted to Tally.</p>
    </section>

    <section className="platform-section">
      <div className="platform-section-heading"><span><Building2 size={18} /></span><div><h2>Branches &amp; warehouses</h2><p>Add locations and assign new retailer orders to a branch.</p></div></div>
      <div className="platform-location-grid">
        <form className="platform-card platform-form" onSubmit={createBranch}>
          <h3><Building2 size={16} /> Add branch</h3>
          <label>Branch name<input required maxLength={100} value={branchName} onChange={event => setBranchName(event.target.value)} placeholder="e.g. Andheri store" /></label>
          <label>Address<input maxLength={240} value={branchAddress} onChange={event => setBranchAddress(event.target.value)} placeholder="Street address (optional)" /></label>
          <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={branchPincode} onChange={event => setBranchPincode(event.target.value.replace(/\D/g, ''))} placeholder="6-digit pincode (optional)" /></label>
          <button className="button button-secondary" disabled={saving}><Plus size={14} /> Add branch</button>
        </form>
        <form className="platform-card platform-form" onSubmit={createWarehouse}>
          <h3><Warehouse size={16} /> Add warehouse</h3>
          <label>Branch<select required value={warehouseBranch} onChange={event => setWarehouseBranch(event.target.value)}><option value="">Select a branch</option>{branches.map(branch => <option value={branch.id} key={branch.id}>{branch.name}</option>)}</select></label>
          <label>Warehouse name<input required maxLength={100} value={warehouseName} onChange={event => setWarehouseName(event.target.value)} placeholder="e.g. Rear storage" /></label>
          <label>Address<input maxLength={240} value={warehouseAddress} onChange={event => setWarehouseAddress(event.target.value)} placeholder="Location details (optional)" /></label>
          <button className="button button-secondary" disabled={saving || !branches.length}><Plus size={14} /> Add warehouse</button>
        </form>
      </div>
      <div className="platform-location-list">{branches.length ? branches.map(branch => <article key={branch.id}><div><Building2 size={16} /><span><b>{branch.name}</b><small>{[branch.address, branch.pincode].filter(Boolean).join(' · ') || 'Address not provided'}</small></span></div><span className="platform-warehouse-count">{branch.warehouses.length} warehouse{branch.warehouses.length === 1 ? '' : 's'}</span>{branch.warehouses.map(warehouse => <small className="platform-warehouse" key={warehouse.id}><Warehouse size={13} /> {warehouse.name}{warehouse.address ? ` · ${warehouse.address}` : ''}</small>)}</article>) : <div className="platform-empty"><Building2 size={17} />No branches yet. Add one to associate a new RFQ with a branch.</div>}</div>
      <p className="platform-footnote">Location data is shared in demo memory and resets with the demo. Branches and warehouses are not yet separate inventory or access-control boundaries.</p>
    </section>

    <section className="platform-section">
      <div className="platform-section-heading"><span><Server size={18} /></span><div><h2>Supplier ERP API &amp; webhooks</h2><p>Receive quotes directly from existing supplier billing or ERP systems.</p></div></div>
      <div className="platform-integration-card">
        <div className="platform-integration-status"><span className={`platform-status-dot ${integration?.configured ? 'is-ready' : ''}`} /><div><b>{integration?.error ? 'Status unavailable' : integration?.configured ? 'Webhook signing configured' : 'Setup required'}</b><small>{integration?.error || 'The secret stays on the backend; it is never returned to the browser.'}</small></div></div>
        <dl><div><dt>Quote webhook</dt><dd><code>POST /api/integrations/erp/rfqs/:rfqId/quotes</code></dd></div><div><dt>Signature</dt><dd><code>x-orderbridge-signature: sha256=&lt;HMAC-SHA256 of raw JSON body&gt;</code></dd></div><div><dt>Server setting</dt><dd><code>ERP_WEBHOOK_SECRET</code> in <code>backend/.env</code></dd></div></dl>
        <p>Only suppliers attached to an RFQ can submit a quote. Requests are signature-checked, validated against requested lines, and require a connected MongoDB database. Treat the secret like a password and rotate it if exposed.</p>
      </div>
    </section>

    <section className="platform-section">
      <div className="platform-section-heading"><span><Globe2 size={18} /></span><div><h2>Language &amp; access</h2><p>Choose the language for workspace navigation.</p></div></div>
      <div className="platform-language-card"><label>Interface language<select value={locale} onChange={event => setLocale(event.target.value)}><option value="en">English</option><option value="hi">Hindi / हिन्दी</option><option value="mr">Marathi / मराठी</option><option value="hinglish">Hinglish</option></select></label><p>Workspace navigation is translated. Other workflow screens remain in English; voice order input supports English, Hindi, Marathi, or Hinglish recognition where the browser provides it (Hinglish uses Hindi recognition).</p></div>
    </section>

    <section className="platform-section">
      <div className="platform-section-heading"><span>{online ? <Activity size={18} /> : <CloudOff size={18} />} </span><div><h2>Offline catalogue viewing</h2><p>Cache a read-only product snapshot on this device for low-connectivity use.</p></div></div>
      <div className="platform-offline-card"><div><b>{online ? 'You are online' : 'You are offline'}</b><small>{catalogueState === 'ready' ? `${catalogue.length} products · ${catalogueCached ? 'loaded from this device cache' : 'refreshed from the server just now'}` : 'Refresh once while online to save a catalogue snapshot.'}</small></div><button className="button button-secondary" disabled={catalogueState === 'loading'} onClick={loadCatalogue}>{catalogueState === 'loading' ? 'Loading…' : online ? 'Refresh & cache catalogue' : 'Try cached catalogue'}</button></div>
      {catalogueState === 'ready' && <div className="platform-catalogue-list">{catalogue.length ? catalogue.map(product => <div key={product.id}><span><b>{product.brand} {product.product}</b><small>{product.pack} · {product.stockStatus}</small></span><strong>{formatINR(product.price)}</strong></div>) : <p>No catalogue products have been added yet.</p>}</div>}
      {catalogueCacheFailed && <p className="platform-footnote" role="alert">Catalogue loaded, but the browser could not save an offline snapshot. Check device storage and try again.</p>}
      {catalogueState === 'error' && <p className="platform-footnote">No cached catalogue is available on this device yet. Connect to the network once and refresh the catalogue.</p>}
      <p className="platform-footnote">The service worker caches only the public catalogue endpoint, not orders or retailer contact data. Offline mode is read-only and requires a prior online refresh.</p>
    </section>

    <section className="platform-section">
      <div className="platform-section-heading"><span><Activity size={18} /></span><div><h2>Price &amp; order audit trail</h2><p>Review tracked order decisions and catalogue price changes.</p></div><button className="button button-secondary platform-audit-export" disabled={!auditTrail.length} onClick={exportAuditCsv}><FileSpreadsheet size={14} /> Export audit CSV</button></div>
      <div className="platform-audit-list">{auditTrail.length ? auditTrail.map(event => <article key={event.id}><span className="platform-audit-mark"><Check size={12} /></span><div><b>{event.action.replaceAll('_', ' ')}</b><small>{event.entity} · {event.entityId} · {event.actor}</small>{event.details?.reference && <small>Order {event.details.reference}</small>}{event.details?.product && <small>{event.details.product}{event.details.oldPrice != null ? ` · ${formatINR(event.details.oldPrice)} → ${formatINR(event.details.newPrice)}` : ''}</small>}{event.details?.lines?.slice(0, 3).map((line, index) => <small key={`${event.id}-line-${index}`}>{line.product}: {line.previousPrice == null ? 'new' : formatINR(line.previousPrice)} → {formatINR(line.newPrice)}</small>)}</div><time>{dateLabel(event.at)}</time></article>) : <div className="platform-empty">No changes recorded yet. New order, quote, approval, status, and catalogue price actions appear here.</div>}</div>
      <p className="platform-footnote">The audit trail is volatile demo data (up to 500 latest changes); it is not tamper-proof or a compliance record. Production use needs durable, access-controlled audit storage.</p>
    </section>
  </div>
}
