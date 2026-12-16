import { useMemo, useRef, useState } from 'react'
import { Barcode, CalendarClock, Camera, Check, ChevronDown, ChevronUp, FileSpreadsheet, FileText, History, Mic, PackageOpen, Percent, Plus, Search, Sparkles, Tag, Trash2, Upload, Volume2, X } from 'lucide-react'
import { apiClient } from '../api/client'
import { formatINR } from '../data/mockData'
import { parseSpokenPriceCommand } from '../utils/catalogueCommands'
import { parseCatalogueFile } from '../utils/catalogueFile'
import './SupplierCatalogue.css'

const blankProduct = { brand: '', product: '', pack: '', unit: '', stock: '', price: '', unitsPerCase: '', category: '', barcode: '', hsn: '' }
const dateToday = new Date().toISOString().slice(0, 10)

function resizeRateCardPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choose a JPEG, PNG, or WebP rate-card photo.'))
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      const result = canvas.toDataURL('image/jpeg', 0.62)
      if (result.length > 200000) reject(new Error('The photo is still too large. Try a smaller or lower-resolution image.'))
      else resolve(result)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read the selected photo.'))
    }
    image.src = url
  })
}

function explainStatus(status) {
  return status === 'out_of_stock' ? 'Out of stock' : status === 'low_stock' ? 'Low stock' : 'In stock'
}

export default function SupplierCatalogue({ catalogue, setCatalogue, schemes, setSchemes, refresh, setError, setNotice }) {
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [productDraft, setProductDraft] = useState(blankProduct)
  const [productEdits, setProductEdits] = useState({})
  const [expandedId, setExpandedId] = useState('')
  const [historyId, setHistoryId] = useState('')
  const [importReport, setImportReport] = useState(null)
  const [bulk, setBulk] = useState({ scope: 'all', value: '', percentage: '', effectiveDate: '' })
  const [voiceText, setVoiceText] = useState('')
  const [listening, setListening] = useState(false)
  const [schemeDraft, setSchemeDraft] = useState({ name: '', type: 'buy_x_get_y', quantity: '', reward: '', discount: '', productIds: [], startDate: '', endDate: '' })
  const uploadRef = useRef(null)
  const photoRef = useRef(null)
  const speechRef = useRef(null)
  const filtered = useMemo(() => catalogue.filter(product => `${product.brand} ${product.product} ${product.pack} ${product.category} ${product.barcode}`.toLowerCase().includes(search.toLowerCase())), [catalogue, search])
  const brands = [...new Set(catalogue.map(item => item.brand))].sort()
  const categories = [...new Set(catalogue.map(item => item.category || 'Uncategorized'))].sort()

  function reportError(message) {
    setError(message)
  }

  async function readImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (file.size > 5 * 1024 * 1024) return setError('Catalogue files must be 5 MB or smaller.')
    setSaving(true)
    try {
      const parsed = await parseCatalogueFile(file)
      setImportReport({ ...parsed, fileName: file.name, source: 'file' })
      if (parsed.errors.length) setError(`${parsed.errors.length} row${parsed.errors.length === 1 ? '' : 's'} need correction. Valid rows can still be imported.`)
    } catch (error) {
      setImportReport(null)
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function readPhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setSaving(true)
    setError('')
    try {
      const image = await resizeRateCardPhoto(file)
      const parsed = await apiClient.demo.parseRateCardPhoto(image)
      const products = []
      const errors = []
      parsed.products.forEach((product, index) => {
        if (!product.brand || !product.product || !product.pack || !Number.isFinite(product.price) || product.price <= 0) {
          errors.push({ row: index + 1, message: 'Confirm brand, product, pack, and a readable price.' })
          return
        }
        products.push({
          ...product,
          stock: 0,
          stockStatus: 'out_of_stock',
          unit: product.unit || 'carton',
          category: product.category || 'Uncategorized',
          unitsPerCase: product.unitsPerCase || 1,
        })
      })
      setImportReport({ products, errors, totalRows: parsed.products.length, fileName: file.name, source: 'photo' })
      if (errors.length) setError(`${errors.length} photo row${errors.length === 1 ? '' : 's'} need review. Valid rows can still be imported.`)
    } catch (error) {
      setImportReport(null)
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function commitImport() {
    if (!importReport?.products.length) return
    setSaving(true)
    setError('')
    try {
      const result = await apiClient.demo.importCatalogue(importReport.products)
      setCatalogue(result.products)
      setImportReport(current => current?.errors.length ? { ...current, products: [] } : null)
      setNotice(`${result.imported} products imported. ${importReport.errors.length ? 'Review the row errors before another upload.' : 'Review stock and prices before sharing the catalogue.'}`)
      await refresh()
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function saveProduct(product, changes) {
    setSaving(true)
    setError('')
    try {
      const updated = await apiClient.demo.updateCatalogue(product.id, changes)
      setCatalogue(current => current.map(item => item.id === updated.id ? updated : item))
      setNotice(`${updated.brand} ${updated.product} updated.`)
      return true
    } catch (error) {
      setError(error.message)
      return false
    } finally {
      setSaving(false)
    }
  }

  function updateProductEdit(product, key, value) {
    setProductEdits(current => ({ ...current, [product.id]: { ...current[product.id], [key]: value } }))
  }

  async function saveProductEdit(product) {
    const draft = productEdits[product.id]
    if (!draft) return
    const changes = { ...draft }
    for (const key of ['stock', 'price', 'unitsPerCase']) {
      if (changes[key] !== undefined) changes[key] = Number(changes[key])
    }
    if (await saveProduct(product, changes)) {
      setProductEdits(current => {
        const next = { ...current }
        delete next[product.id]
        return next
      })
    }
  }

  async function addProduct(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await apiClient.demo.importCatalogue([{
        ...productDraft,
        stock: Number(productDraft.stock),
        price: Number(productDraft.price),
        unitsPerCase: Number(productDraft.unitsPerCase),
        stockStatus: Number(productDraft.stock) === 0 ? 'out_of_stock' : Number(productDraft.stock) < 35 ? 'low_stock' : 'in_stock',
      }])
      setCatalogue(result.products)
      setProductDraft(blankProduct)
      setNotice('Product added to the shared demo catalogue.')
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function setStockStatus(product, status) {
    setSaving(true)
    setError('')
    try {
      const updated = await apiClient.demo.updateCatalogueStockStatus(product.id, status)
      setCatalogue(current => current.map(item => item.id === updated.id ? updated : item))
      setNotice(`${updated.brand} ${updated.product}: ${explainStatus(updated.stockStatus)}.`)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function applyBulk(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await apiClient.demo.bulkUpdateCataloguePrices({
        ...bulk,
        percentage: Number(bulk.percentage),
        value: bulk.scope === 'all' ? undefined : bulk.value,
      })
      setCatalogue(result.products)
      setNotice(result.scheduled
        ? `${result.updated} prices scheduled for ${new Date(`${result.effectiveDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.`
        : `${result.updated} prices updated and added to price history.`)
      setBulk(current => ({ ...current, percentage: '' }))
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function runVoicePriceUpdate() {
    setError('')
    try {
      const { product, price } = parseSpokenPriceCommand(voiceText, catalogue)
      if (await saveProduct(product, { price })) setVoiceText('')
    } catch (error) {
      setError(error.message)
    }
  }

  function startListening() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) {
      setError('Voice input is not supported in this browser. Type the price update command instead.')
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'hi-IN'
    recognition.interimResults = false
    recognition.onresult = event => setVoiceText(event.results[0][0].transcript)
    recognition.onerror = event => setError(`Voice recognition failed: ${event.error}. You can type the command instead.`)
    recognition.onend = () => setListening(false)
    speechRef.current = recognition
    setListening(true)
    recognition.start()
  }

  async function createScheme(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const result = await apiClient.demo.createCatalogueScheme({
        ...schemeDraft,
        quantity: Number(schemeDraft.quantity),
        reward: Number(schemeDraft.reward),
        discount: Number(schemeDraft.discount),
      })
      setSchemes(result.schemes)
      setSchemeDraft(current => ({ ...current, name: '' }))
      setNotice('Scheme saved to the demo catalogue.')
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteScheme(id) {
    setSaving(true)
    setError('')
    try {
      const result = await apiClient.demo.deleteCatalogueScheme(id)
      setSchemes(result.schemes)
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  function downloadTemplate() {
    const rows = [
      ['brand', 'product', 'pack', 'unit', 'unitsPerCase', 'category', 'barcode', 'hsn', 'stock', 'stockStatus', 'price'],
    ]
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'orderbridge-catalogue-template.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return <div className="supplier-catalogue-workspace">
    <section className="catalogue-tools panel">
      <header className="catalogue-tools-heading"><div><span className="eyebrow"><Sparkles size={12} /> PRODUCT &amp; PRICE OPERATIONS</span><h2>Catalogue &amp; price list</h2><p>Review every imported value before it updates your shared demo catalogue.</p></div><div className="catalogue-import-buttons">
        <button className="button button-secondary" onClick={downloadTemplate}><FileSpreadsheet size={14} /> CSV template</button>
        <button className="button button-secondary" onClick={() => uploadRef.current?.click()}><Upload size={14} /> CSV / Excel / PDF</button>
        <input ref={uploadRef} className="sr-only" type="file" accept=".csv,.xlsx,.pdf,text/csv,application/pdf" onChange={readImportFile} aria-label="Upload CSV, Excel or PDF catalogue" />
        <button className="button button-primary" onClick={() => photoRef.current?.click()}><Camera size={14} /> Photo-to-price-list</button>
        <input ref={photoRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={readPhoto} aria-label="Photograph or upload a supplier rate card" />
      </div></header>
      <div className="catalogue-import-explainer"><FileText size={14} /><span>CSV and Excel are read in this browser. Text-based PDFs are extracted locally; scanned PDFs need a photo. Rate-card photo parsing uses your optional server-side OpenAI key.</span></div>
      {importReport && <div className="catalogue-review">
        <div className="catalogue-review-heading"><div><b>{importReport.fileName}</b><small>{importReport.totalRows} rows found · {importReport.products.length} ready to import · {importReport.errors.length} need correction</small></div><div><button className="button button-secondary" disabled={saving} onClick={() => setImportReport(null)}>Discard</button><button className="button button-primary" disabled={saving || !importReport.products.length} onClick={commitImport}>{saving ? 'Importing…' : `Import ${importReport.products.length} rows`}</button></div></div>
        {importReport.products.length > 0 && <div className="catalogue-review-products">{importReport.products.slice(0, 5).map((product, index) => <span key={`${product.brand}-${product.product}-${index}`}><b>{product.brand} {product.product}</b><small>{product.pack} · {formatINR(product.price)} · {product.stockStatus?.replaceAll('_', ' ')}</small></span>)}</div>}
        {importReport.products.length > 5 && <small className="catalogue-review-more">and {importReport.products.length - 5} more valid rows</small>}
        {importReport.errors.length > 0 && <details className="catalogue-import-errors" open><summary>Error report · {importReport.errors.length} rows</summary><ul>{importReport.errors.map((item, index) => <li key={`${item.row}-${index}`}><b>{item.row ? `Row ${item.row}: ` : ''}</b>{item.message}</li>)}</ul></details>}
      </div>}
    </section>

    <section className="catalogue-tools panel">
      <div className="catalogue-operations-grid">
        <form className="catalogue-operation-card" onSubmit={runVoicePriceUpdate}>
          <div className="catalogue-operation-heading"><span><Volume2 size={16} /></span><div><b>Voice price update</b><small>Speak or type a command; confirm before saving.</small></div></div>
          <div className="catalogue-voice-input"><input value={voiceText} onChange={event => setVoiceText(event.target.value)} placeholder="Speak or type a price update" aria-label="Voice price update command" /><button type="button" className={`icon-button ${listening ? 'listening' : ''}`} onClick={startListening} aria-label={listening ? 'Listening for price command' : 'Speak price update'}><Mic size={16} /></button></div>
          <button className="button button-secondary" disabled={saving || !voiceText.trim()}><Check size={13} /> Apply price command</button>
        </form>

        <form className="catalogue-operation-card" onSubmit={applyBulk}>
          <div className="catalogue-operation-heading"><span><Percent size={16} /></span><div><b>Bulk price change</b><small>Increase, decrease, or schedule a price update.</small></div></div>
          <div className="catalogue-bulk-fields"><label>Apply to<select value={bulk.scope} onChange={event => setBulk(current => ({ ...current, scope: event.target.value, value: '' }))}><option value="all">All products</option><option value="brand">Brand</option><option value="category">Category</option></select></label>
            {bulk.scope !== 'all' && <label>{bulk.scope === 'brand' ? 'Brand' : 'Category'}<select required value={bulk.value} onChange={event => setBulk(current => ({ ...current, value: event.target.value }))}><option value="">Choose one</option>{(bulk.scope === 'brand' ? brands : categories).map(value => <option key={value}>{value}</option>)}</select></label>}
            <label>Change (%)<input type="number" min="-90" max="500" step="0.1" required value={bulk.percentage} onChange={event => setBulk(current => ({ ...current, percentage: event.target.value }))} placeholder="e.g. 5 or -2" /></label>
            <label>Effective from<input type="date" min={dateToday} required value={bulk.effectiveDate} onChange={event => setBulk(current => ({ ...current, effectiveDate: event.target.value }))} /></label>
          </div><button className="button button-secondary" disabled={saving}><CalendarClock size={13} /> Apply / schedule change</button>
        </form>

        <form className="catalogue-operation-card catalogue-scheme-builder" onSubmit={createScheme}>
          <div className="catalogue-operation-heading"><span><Tag size={16} /></span><div><b>Scheme builder</b><small>Create a dated case offer for selected products.</small></div></div>
          <div className="catalogue-bulk-fields"><label>Scheme name<input required maxLength={100} value={schemeDraft.name} onChange={event => setSchemeDraft(current => ({ ...current, name: event.target.value }))} placeholder="October case offer" /></label>
            <label>Offer type<select value={schemeDraft.type} onChange={event => setSchemeDraft(current => ({ ...current, type: event.target.value }))}><option value="buy_x_get_y">Buy X get Y</option><option value="slab_discount">Slab discount</option><option value="case_discount">Case discount</option></select></label>
            {schemeDraft.type === 'buy_x_get_y' ? <><label>Buy<input type="number" min="1" required value={schemeDraft.quantity} onChange={event => setSchemeDraft(current => ({ ...current, quantity: event.target.value }))} /></label><label>Get free<input type="number" min="1" required value={schemeDraft.reward} onChange={event => setSchemeDraft(current => ({ ...current, reward: event.target.value }))} /></label></> : <label>Discount (%)<input type="number" min="0.1" max="100" step="0.1" required value={schemeDraft.discount} onChange={event => setSchemeDraft(current => ({ ...current, discount: event.target.value }))} /></label>}
            <label>Start date<input type="date" required value={schemeDraft.startDate} onChange={event => setSchemeDraft(current => ({ ...current, startDate: event.target.value }))} /></label><label>End date<input type="date" min={schemeDraft.startDate} required value={schemeDraft.endDate} onChange={event => setSchemeDraft(current => ({ ...current, endDate: event.target.value }))} /></label>
            <label className="catalogue-scheme-products">Products<select multiple required value={schemeDraft.productIds} onChange={event => setSchemeDraft(current => ({ ...current, productIds: [...event.target.selectedOptions].map(option => option.value) }))}>{catalogue.map(product => <option key={product.id} value={product.id}>{product.brand} {product.product}</option>)}</select><small>Use Ctrl or Command to select multiple products.</small></label>
          </div><button className="button button-secondary" disabled={saving}><Plus size={13} /> Save scheme</button>
          {schemes.length > 0 && <div className="catalogue-scheme-list">{schemes.map(scheme => <article key={scheme.id}><div><b>{scheme.name}</b><small>{scheme.type === 'buy_x_get_y' ? `Buy ${scheme.quantity}, get ${scheme.reward} free` : `${scheme.discount}% discount`} · {scheme.startDate} to {scheme.endDate}</small></div><button onClick={() => deleteScheme(scheme.id)} type="button" aria-label={`Delete ${scheme.name}`}><Trash2 size={13} /></button></article>)}</div>}
        </form>
      </div>
    </section>

    <section className="panel catalogue-panel supplier-catalogue-panel">
      <div className="panel-heading supplier-catalogue-heading"><div><h2>Product details &amp; stock</h2><p>Set case information, identifiers, tax code, price, and availability per item.</p></div><div className="catalogue-stock-summary"><span>{catalogue.length} products</span><span>{catalogue.filter(item => item.stockStatus === 'in_stock').length} in stock</span><span>{catalogue.filter(item => item.stockStatus === 'low_stock').length} low</span><span>{catalogue.filter(item => item.stockStatus === 'out_of_stock').length} out</span></div></div>
      <form className="catalogue-add-product catalogue-add-product-wide" onSubmit={addProduct}>
        <div><b>Add product</b><small>New rows start with demo stock only.</small></div>
        <label>Brand<input required maxLength={100} value={productDraft.brand} onChange={event => setProductDraft(current => ({ ...current, brand: event.target.value }))} placeholder="Brand" /></label>
        <label>Product<input required maxLength={160} value={productDraft.product} onChange={event => setProductDraft(current => ({ ...current, product: event.target.value }))} placeholder="Product name" /></label>
        <label>Pack<input required maxLength={120} value={productDraft.pack} onChange={event => setProductDraft(current => ({ ...current, pack: event.target.value }))} placeholder="1 kg · 10 packets" /></label>
        <label>Unit<input required maxLength={32} value={productDraft.unit} onChange={event => setProductDraft(current => ({ ...current, unit: event.target.value }))} /></label>
        <label>Units / case<input required type="number" min="1" value={productDraft.unitsPerCase} onChange={event => setProductDraft(current => ({ ...current, unitsPerCase: event.target.value }))} /></label>
        <label>Category<input required maxLength={60} value={productDraft.category} onChange={event => setProductDraft(current => ({ ...current, category: event.target.value }))} placeholder="Packaged foods" /></label>
        <label>Barcode<input maxLength={32} value={productDraft.barcode} onChange={event => setProductDraft(current => ({ ...current, barcode: event.target.value }))} placeholder="Optional" /></label>
        <label>GST / HSN<input maxLength={16} value={productDraft.hsn} onChange={event => setProductDraft(current => ({ ...current, hsn: event.target.value }))} placeholder="Optional" /></label>
        <label>Stock<input required type="number" min="0" max="1000000" step="1" value={productDraft.stock} onChange={event => setProductDraft(current => ({ ...current, stock: event.target.value }))} /></label>
        <label>Price (Rs)<input required type="number" min="0" max="10000000" step="0.01" value={productDraft.price} onChange={event => setProductDraft(current => ({ ...current, price: event.target.value }))} /></label>
        <button className="button button-secondary" disabled={saving}><Check size={14} /> Add product</button>
      </form>
      <label className="catalogue-search"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search product, category, barcode or pack" /></label>
      <div className="catalogue-table catalogue-editable supplier-catalogue-table">
        <div className="catalogue-head"><span>PRODUCT / STATUS</span><span>PACK / CASE</span><span>STOCK</span><span>WHOLESALE PRICE</span><span>AVAILABILITY</span><span>DETAILS</span></div>
        {filtered.map(product => <div className="supplier-catalogue-row-wrap" key={product.id}>
          <div className="catalogue-row">
            <div className="catalogue-product-cell"><b>{product.brand} {product.product}</b><small><i className={`catalogue-stock-dot ${product.stockStatus === 'out_of_stock' ? 'out' : product.stockStatus === 'low_stock' ? 'low' : ''}`} />{explainStatus(product.stockStatus || (product.stock === 0 ? 'out_of_stock' : product.stock < 35 ? 'low_stock' : 'in_stock'))} · {product.category || 'Uncategorized'}</small></div>
            <input aria-label={`${product.product} pack size`} value={productEdits[product.id]?.pack ?? product.pack} onChange={event => updateProductEdit(product, 'pack', event.target.value)} onBlur={() => saveProductEdit(product)} />
            <input aria-label={`${product.product} available units`} type="number" min="0" value={productEdits[product.id]?.stock ?? product.stock} onChange={event => updateProductEdit(product, 'stock', event.target.value)} onBlur={() => saveProductEdit(product)} />
            <div className="supplier-price-input"><span>Rs</span><input aria-label={`${product.product} price in rupees`} type="number" min="0" max="10000000" step="0.01" value={productEdits[product.id]?.price ?? product.price} onChange={event => updateProductEdit(product, 'price', event.target.value)} onBlur={() => saveProductEdit(product)} /></div>
            <select className={`catalogue-stock-select stock-${product.stockStatus || 'in_stock'}`} aria-label={`${product.product} stock status`} value={product.stockStatus || (product.stock === 0 ? 'out_of_stock' : product.stock < 35 ? 'low_stock' : 'in_stock')} onChange={event => setStockStatus(product, event.target.value)} disabled={saving}><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select>
            <button type="button" className="catalogue-detail-toggle" aria-expanded={expandedId === product.id} onClick={() => setExpandedId(current => current === product.id ? '' : product.id)}>{expandedId === product.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Details</button>
          </div>
          {expandedId === product.id && <div className="catalogue-product-details"><label>Brand<input value={productEdits[product.id]?.brand ?? product.brand} onChange={event => updateProductEdit(product, 'brand', event.target.value)} /></label><label>Units per case<input type="number" min="1" value={productEdits[product.id]?.unitsPerCase ?? product.unitsPerCase ?? 1} onChange={event => updateProductEdit(product, 'unitsPerCase', event.target.value)} /></label><label>Category<input value={productEdits[product.id]?.category ?? product.category ?? ''} onChange={event => updateProductEdit(product, 'category', event.target.value)} /></label><label>Barcode<input value={productEdits[product.id]?.barcode ?? product.barcode ?? ''} onChange={event => updateProductEdit(product, 'barcode', event.target.value)} /></label><label>GST / HSN<input value={productEdits[product.id]?.hsn ?? product.hsn ?? ''} onChange={event => updateProductEdit(product, 'hsn', event.target.value)} /></label><button className="button button-secondary" onClick={() => saveProductEdit(product)}><Check size={13} /> Save details</button><button className="catalogue-history-toggle" onClick={() => setHistoryId(current => current === product.id ? '' : product.id)}><History size={13} /> Price history {historyId === product.id ? <ChevronUp size={13} /> : <ChevronDown size={13} />}</button>
            {historyId === product.id && <div className="catalogue-history-list">{(product.priceHistory || []).slice().reverse().map((entry, index) => <span key={`${entry.effectiveAt}-${index}`}><b>{formatINR(entry.price)}</b><small>{new Date(entry.effectiveAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · {entry.source}</small></span>)}
              {(product.pendingPriceChanges || []).map((entry, index) => <span className="scheduled-price" key={`${entry.effectiveDate}-${index}`}><b>{formatINR(entry.price)}</b><small>Scheduled · {entry.effectiveDate}</small></span>)}</div>}
          </div>}
        </div>)}
        {!filtered.length && <div className="empty-state">No catalogue products match that search.</div>}
      </div>
      <p className="supplier-disclaimer">Catalogue, price history, schemes, and stock levels are sample demo data kept in memory and reset on backend restart. Review all imports before publishing. No inventory system, payment, or delivery is connected.</p>
    </section>
  </div>
}
