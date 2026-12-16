import { useEffect, useState } from 'react'
import { BadgePercent, Check, LockKeyhole, Package, Save, Truck } from 'lucide-react'
import { apiClient } from '../api/client'
import { formatINR } from '../data/mockData'
import './SupplierPricingControls.css'

const tierNames = ['A', 'B', 'C']
const terms = [
  { value: 'advance', label: 'Advance' },
  { value: 'net7', label: 'Net 7' },
  { value: 'net15', label: 'Net 15' },
]

function defaultPricingControl(supplier, catalogue) {
  const visibleProductIds = catalogue.map(product => product.id)
  const tier = () => ({ priceAdjustmentPercent: 0, schemeIds: [], paymentTerms: '', visibleProductIds: [...visibleProductIds] })
  return {
    tiers: { A: tier(), B: tier(), C: tier() },
    retailerRules: Object.fromEntries((supplier.retailers || []).map(retailer => [
      retailer.id,
      { tier: 'B', paymentTerms: 'inherit', minimumOrderValue: 0 },
    ])),
    productMinimums: {},
    freight: { type: '', freeAbove: 0, flatFee: 0, pincodeCharges: {} },
    quoteControls: {
      trustedRetailerIds: [],
      standardProductIds: [],
      autoQuoteEnabled: false,
      requireApproval: true,
      floorPrices: {},
    },
  }
}

export default function SupplierPricingControls({ supplier, catalogue, schemes, onSupplierUpdated, onError, onNotice, onOpenOnboarding }) {
  const [pricing, setPricing] = useState(() => structuredClone(supplier.pricingControl || defaultPricingControl(supplier, catalogue)))
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pincodeText, setPincodeText] = useState(() => Object.entries(pricing.freight.pincodeCharges || {}).map(([pin, fee]) => `${pin}: ${fee}`).join('\n'))

  useEffect(() => {
    let active = true
    setLoading(true)
    apiClient.demo.supplierPricing(supplier.slug).then(result => {
      if (!active) return
      setPricing(structuredClone(result.pricingControl))
      setPincodeText(Object.entries(result.pricingControl.freight.pincodeCharges || {}).map(([pin, fee]) => `${pin}: ${fee}`).join('\n'))
    }).catch(error => {
      if (active) onError(error.message)
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [supplier.slug, onError])

  function updateTier(tier, key, value) {
    setPricing(current => ({ ...current, tiers: { ...current.tiers, [tier]: { ...current.tiers[tier], [key]: value } } }))
  }

  function updateRetailer(retailerId, key, value) {
    setPricing(current => ({
      ...current,
      retailerRules: { ...current.retailerRules, [retailerId]: { ...current.retailerRules[retailerId], [key]: value } },
    }))
  }

  function updateFreight(key, value) {
    setPricing(current => ({ ...current, freight: { ...current.freight, [key]: value } }))
  }

  function updateQuoteControls(key, value) {
    setPricing(current => ({ ...current, quoteControls: { ...current.quoteControls, [key]: value } }))
  }

  function parsePincodeCharges() {
    const charges = {}
    const lines = pincodeText.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    for (const [index, line] of lines.entries()) {
      const match = line.match(/^(\d{6})\s*:\s*(\d+(?:\.\d{1,2})?)$/)
      if (!match) throw new Error(`Pincode charge on line ${index + 1} must use the format 400001: 50.`)
      if (Object.hasOwn(charges, match[1])) throw new Error(`Pincode ${match[1]} is listed more than once.`)
      charges[match[1]] = Number(match[2])
    }
    return charges
  }

  async function savePricing(event) {
    event.preventDefault()
    onError('')
    setSaving(true)
    try {
      const result = await apiClient.demo.updateSupplierPricing(supplier.slug, {
        ...pricing,
        freight: { ...pricing.freight, pincodeCharges: parsePincodeCharges() },
      })
      onSupplierUpdated(result.pricingControl)
      setPricing(structuredClone(result.pricingControl))
      onNotice('Your private prices, customer terms, and freight rules are saved.')
    } catch (error) {
      onError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return <form className="pricing-controls" onSubmit={savePricing}>
    <header className="pricing-controls-heading">
      <div>
        <span className="eyebrow"><LockKeyhole size={13} /> SUPPLIER-OWNED PRICING</span>
        <h2>Pricing control &amp; privacy</h2>
        <p>Set which products each retailer tier sees, their price adjustment, schemes, and terms.</p>
      </div>
      <span className="pricing-owner-note"><Check size={14} /> Only you control your prices</span>
    </header>

    <section className="pricing-section">
      <div className="pricing-section-title"><BadgePercent size={17} /><div><h3>Private price lists by retailer tier</h3><p>Price adjustments are previews against your catalogue price. Your base prices are never changed here.</p></div></div>
      <div className="pricing-tier-grid">
        {tierNames.map(tier => {
          const settings = pricing.tiers[tier]
          return <article className={`pricing-tier-card pricing-tier-${tier.toLowerCase()}`} key={tier}>
            <div className="pricing-tier-heading"><span>Tier {tier}</span><small>{tier === 'A' ? 'Preferred' : tier === 'B' ? 'Regular' : 'New / limited'}</small></div>
            <label>Price adjustment (%)<input type="number" min="-90" max="500" step="0.1" value={settings.priceAdjustmentPercent} onChange={event => updateTier(tier, 'priceAdjustmentPercent', Number(event.target.value))} /><small>Negative = discount · positive = markup</small></label>
            <label>Default payment terms<select required value={settings.paymentTerms} onChange={event => updateTier(tier, 'paymentTerms', event.target.value)}><option value="">Select terms</option>{terms.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
            <fieldset className="pricing-tier-products"><legend>Products this tier can see</legend>
              {catalogue.map(product => <label key={product.id}><input type="checkbox" checked={settings.visibleProductIds.includes(product.id)} onChange={event => updateTier(tier, 'visibleProductIds', event.target.checked ? [...settings.visibleProductIds, product.id] : settings.visibleProductIds.filter(id => id !== product.id))} /><span>{product.brand} {product.product}<small>{formatINR(product.price)} → {formatINR(product.price * (1 + settings.priceAdjustmentPercent / 100))}</small></span></label>)}
              {!catalogue.length && <small>Add products to your catalogue to create a private list.</small>}
            </fieldset>
            <fieldset className="pricing-tier-schemes"><legend>Available schemes</legend>
              {schemes.map(scheme => <label key={scheme.id}><input type="checkbox" checked={settings.schemeIds.includes(scheme.id)} onChange={event => updateTier(tier, 'schemeIds', event.target.checked ? [...settings.schemeIds, scheme.id] : settings.schemeIds.filter(id => id !== scheme.id))} /><span>{scheme.name}</span></label>)}
              {!schemes.length && <small>Create schemes in Price list tools to assign them to a tier.</small>}
            </fieldset>
          </article>
        })}
      </div>
    </section>

    <section className="pricing-section">
      <div className="pricing-section-title"><Package size={17} /><div><h3>Retailer terms &amp; access</h3><p>Choose an individual tier, credit term, and minimum order value for each retailer.</p></div></div>
      {supplier.retailers?.length
        ? <div className="pricing-retailer-list">{supplier.retailers.map(retailer => {
          const rule = pricing.retailerRules[retailer.id] || { tier: 'B', paymentTerms: 'inherit', minimumOrderValue: 0 }
          return <article className="pricing-retailer-row" key={retailer.id}>
            <div><b>{retailer.name || 'Imported retailer'}</b><small>{retailer.phone ? `${retailer.phone.slice(0, 5)}•••••` : 'Demo retailer'}</small></div>
            <label>Price tier<select value={rule.tier} onChange={event => updateRetailer(retailer.id, 'tier', event.target.value)}>{tierNames.map(tier => <option key={tier} value={tier}>Tier {tier}</option>)}</select></label>
            <label>Payment terms<select value={rule.paymentTerms} onChange={event => updateRetailer(retailer.id, 'paymentTerms', event.target.value)}><option value="inherit">Use tier default</option>{terms.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}</select></label>
            <label>Minimum order value (Rs)<input type="number" min="0" max="100000000" step="1" value={rule.minimumOrderValue} onChange={event => updateRetailer(retailer.id, 'minimumOrderValue', Number(event.target.value))} /></label>
          </article>
        })}</div>
        : <div className="pricing-empty-retailers"><p>Import your existing retailer contacts first. Their numbers stay in your supplier demo account and can be assigned private tiers here.</p><button className="button button-secondary" type="button" onClick={onOpenOnboarding}>Open retailer onboarding</button></div>}
    </section>

    <section className="pricing-section">
      <div className="pricing-section-title"><Package size={17} /><div><h3>Minimum quantity by product</h3><p>Set a supplier-defined minimum quantity for each line item. Leave at 0 for no minimum.</p></div></div>
      <div className="pricing-minimum-list">{catalogue.map(product => <label key={product.id}><span>{product.brand} {product.product}<small>{product.pack} · {product.unit}</small></span><input aria-label={`Minimum quantity for ${product.brand} ${product.product}`} type="number" min="0" max="1000000" step="1" value={pricing.productMinimums[product.id] ?? 0} onChange={event => setPricing(current => ({ ...current, productMinimums: { ...current.productMinimums, [product.id]: Number(event.target.value) } }))} /></label>)}</div>
    </section>

    <section className="pricing-section">
      <div className="pricing-section-title"><Truck size={17} /><div><h3>Freight rules</h3><p>Set the charge the retailer sees; per-pincode rules use the six-digit delivery pincode.</p></div></div>
      <div className="pricing-freight-grid">
        <label>Rule<select required value={pricing.freight.type} onChange={event => updateFreight('type', event.target.value)}><option value="">Select freight rule</option><option value="free_above">Free above order value</option><option value="flat">Flat fee</option><option value="per_pincode">Per-pincode charge</option></select></label>
        {pricing.freight.type === 'free_above' && <label>Free freight from (Rs)<input type="number" min="0" max="100000000" step="1" value={pricing.freight.freeAbove} onChange={event => updateFreight('freeAbove', Number(event.target.value))} /></label>}
        {pricing.freight.type === 'flat' && <label>Flat freight fee (Rs)<input type="number" min="0" max="10000000" step="1" value={pricing.freight.flatFee} onChange={event => updateFreight('flatFee', Number(event.target.value))} /></label>}
        {pricing.freight.type === 'per_pincode' && <label className="pricing-pincode-field">Pincode charges<textarea rows="4" placeholder={'400001: 50\n400003: 75'} value={pincodeText} onChange={event => setPincodeText(event.target.value)} /><small>One rule per line, in the format 400001: 50.</small></label>}
      </div>
    </section>

    <section className="pricing-section">
      <div className="pricing-section-title"><BadgePercent size={17} /><div><h3>Auto-quote &amp; counter-offer guardrails</h3><p>Automate only standard catalogue lines for retailers you trust. Your approval is on by default.</p></div></div>
      <label className="pricing-toggle"><input type="checkbox" checked={pricing.quoteControls.autoQuoteEnabled} onChange={event => updateQuoteControls('autoQuoteEnabled', event.target.checked)} /><span><b>Prepare eligible auto-quotes</b><small>Match trusted retailer and standard product selections below.</small></span></label>
      <label className="pricing-toggle"><input type="checkbox" checked={pricing.quoteControls.requireApproval} onChange={event => updateQuoteControls('requireApproval', event.target.checked)} /><span><b>Require my approval before sending</b><small>When enabled, auto-quotes stay as drafts until you review and send them.</small></span></label>
      <div className="pricing-autoquote-grid">
        <fieldset className="pricing-tier-products"><legend>Trusted retailers</legend>
          {supplier.retailers?.map(retailer => <label key={retailer.id}><input type="checkbox" checked={pricing.quoteControls.trustedRetailerIds.includes(retailer.id)} onChange={event => updateQuoteControls('trustedRetailerIds', event.target.checked ? [...pricing.quoteControls.trustedRetailerIds, retailer.id] : pricing.quoteControls.trustedRetailerIds.filter(id => id !== retailer.id))} /><span>{retailer.name || `${retailer.phone.slice(0, 5)}•••••`}</span></label>)}
          {!supplier.retailers?.length && <small>Import your existing retailers in Get started.</small>}
        </fieldset>
        <fieldset className="pricing-tier-products"><legend>Standard products</legend>
          {catalogue.map(product => <label key={product.id}><input type="checkbox" checked={pricing.quoteControls.standardProductIds.includes(product.id)} onChange={event => updateQuoteControls('standardProductIds', event.target.checked ? [...pricing.quoteControls.standardProductIds, product.id] : pricing.quoteControls.standardProductIds.filter(id => id !== product.id))} /><span>{product.brand} {product.product}</span></label>)}
        </fieldset>
      </div>
      <div className="pricing-minimum-list">{catalogue.map(product => <label key={product.id}><span>{product.brand} {product.product}<small>Minimum acceptable counter price per {product.unit} (Rs)</small></span><input aria-label={`Floor price for ${product.brand} ${product.product}`} type="number" min="0" max="10000000" step="0.01" value={pricing.quoteControls.floorPrices[product.id] ?? ''} placeholder="No floor set" onChange={event => {
        const floorPrices = { ...pricing.quoteControls.floorPrices }
        if (event.target.value === '') delete floorPrices[product.id]
        else floorPrices[product.id] = Number(event.target.value)
        updateQuoteControls('floorPrices', floorPrices)
      }} /></label>)}</div>
      <p className="pricing-autoquote-note">Auto-quotes are matched using the selected connected retailer and exact catalogue product/pack. With approval enabled, they wait in your RFQ inbox. Turning approval off sends eligible quotes automatically; OrderBridge never approves an order.</p>
    </section>

    <footer className="pricing-controls-footer"><span><LockKeyhole size={14} /> Saving these rules never edits your supplier catalogue prices.</span><button className="button button-primary" disabled={saving || loading}><Save size={14} />{loading ? 'Loading…' : saving ? 'Saving…' : 'Save pricing controls'}</button></footer>
    <p className="pricing-demo-warning">Demo only: there is no login or access enforcement yet. Avoid entering confidential customer-specific prices.</p>
  </form>
}
