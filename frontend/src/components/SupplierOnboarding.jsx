import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BadgeCheck, Building2, Camera, Check, Clock3, Copy, QrCode, ShieldCheck, Trash2, Upload, Users, UserPlus } from 'lucide-react'
import { apiClient } from '../api/client'
import './SupplierOnboarding.css'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const roles = ['owner', 'sales', 'dispatch', 'accounts']
const emptyProfile = {
  shopName: '',
  gstin: '',
  address: '',
  photos: [],
  categories: [],
  brands: [],
  pincodes: [],
  deliveryDays: [],
  cutoffTime: '',
}
const parseList = value => value.split(/[,\n]/).map(item => item.trim()).filter(Boolean)

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`${file.name} is not an image file.`))
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error(`${file.name} is larger than 8 MB.`))
      return
    }
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 600 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(objectUrl)
      const photo = canvas.toDataURL('image/jpeg', 0.55)
      if (photo.length > 50000) reject(new Error(`${file.name} is too detailed to include. Choose a smaller image.`))
      else resolve(photo)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error(`${file.name} could not be read as an image.`))
    }
    image.src = objectUrl
  })
}

export default function SupplierOnboarding({ supplier, catalogueCount, hasQuote, onSupplierUpdated, onNavigate, onRefresh, onNotice, onError }) {
  const [profileDraft, setProfileDraft] = useState(emptyProfile)
  const [categoryText, setCategoryText] = useState('')
  const [brandText, setBrandText] = useState('')
  const [pincodeText, setPincodeText] = useState('')
  const [qr, setQr] = useState('')
  const [staffDraft, setStaffDraft] = useState({ name: '', phone: '', role: '' })
  const [retailerPhones, setRetailerPhones] = useState('')
  const [busy, setBusy] = useState(false)
  const [gstinEdited, setGstinEdited] = useState(false)

  const supplierSlug = supplier?.slug || ''
  const profileKey = JSON.stringify(supplier?.profile || emptyProfile)
  useEffect(() => {
    const profile = supplier?.profile || emptyProfile
    setProfileDraft({ ...emptyProfile, ...profile })
    setCategoryText(profile.categories?.join(', ') || '')
    setBrandText(profile.brands?.join(', ') || '')
    setPincodeText(profile.pincodes?.join(', ') || '')
    setGstinEdited(false)
  }, [supplierSlug, profileKey])

  const inviteUrl = useMemo(() => `${window.location.origin}/connect/${encodeURIComponent(supplierSlug)}`, [supplierSlug])
  useEffect(() => {
    if (!supplierSlug) return
    let active = true
    setQr('')
    import('qrcode').then(({ default: QRCode }) =>
      QRCode.toDataURL(inviteUrl, { width: 176, margin: 1, color: { dark: '#263251', light: '#ffffff' } }),
    ).then(image => {
      if (active) setQr(image)
    }).catch(error => {
      if (active) onError(`Could not create the local invite QR code: ${error.message}`)
    })
    return () => { active = false }
  }, [inviteUrl, onError, supplierSlug])

  const hasValidGstinFormat = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(profileDraft.gstin.trim().toUpperCase())
  const checklist = [
    { label: 'Business profile & service area', complete: Boolean(profileDraft.address.trim() && profileDraft.categories.length && profileDraft.brands.length && profileDraft.pincodes.length && profileDraft.deliveryDays.length), action: 'Complete profile', onClick: () => document.getElementById('supplier-profile-name')?.focus() },
    { label: 'Add your catalogue', complete: catalogueCount > 0, action: 'Open catalogue', onClick: () => onNavigate('catalogue') },
    { label: 'Bring your first retailer', complete: Boolean(supplier?.retailers?.length), action: 'Import retailers', onClick: () => document.getElementById('retailer-import-phones')?.focus() },
    { label: 'Send your first quote', complete: hasQuote, action: 'Open RFQ inbox', onClick: () => onNavigate('inbox') },
  ]
  const completedCount = checklist.filter(item => item.complete).length
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`Connect with ${profileDraft.shopName || supplier?.name || 'our wholesale business'} on OrderBridge in your browser—no app install needed: ${inviteUrl}`)}`

  async function saveProfile(event) {
    event.preventDefault()
    setBusy(true)
    onError('')
    try {
      const updated = await apiClient.demo.updateSupplierProfile(supplierSlug, {
        ...profileDraft,
        gstin: profileDraft.gstin.trim().toUpperCase(),
        categories: parseList(categoryText),
        brands: parseList(brandText),
        pincodes: parseList(pincodeText),
      })
      onSupplierUpdated(updated)
      onNotice('Business profile and service area saved to the shared demo.')
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function addPhotos(event) {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (files.length + profileDraft.photos.length > 3) {
      onError('Add up to 3 business photos.')
      return
    }
    try {
      const photos = await Promise.all(files.map(resizePhoto))
      setProfileDraft(current => ({ ...current, photos: [...current.photos, ...photos] }))
      onError('')
    } catch (error) {
      onError(error.message)
    }
  }

  async function addStaff(event) {
    event.preventDefault()
    setBusy(true)
    onError('')
    try {
      const staff = await apiClient.demo.addSupplierStaff(supplierSlug, staffDraft)
      onSupplierUpdated({ ...supplier, staff })
      setStaffDraft({ name: '', phone: '', role: '' })
      onNotice('Team member added to the demo workspace. No login account was created.')
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function removeStaff(staffId) {
    setBusy(true)
    onError('')
    try {
      const staff = await apiClient.demo.removeSupplierStaff(supplierSlug, staffId)
      onSupplierUpdated({ ...supplier, staff })
      onNotice('Team member removed from the demo list.')
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function importRetailers(event) {
    event.preventDefault()
    const phones = parseList(retailerPhones)
    if (!phones.length) {
      onError('Enter at least one retailer phone number.')
      return
    }
    setBusy(true)
    onError('')
    try {
      const result = await apiClient.demo.importRetailers(supplierSlug, phones)
      onSupplierUpdated({ ...supplier, retailers: result.retailers })
      setRetailerPhones('')
      onNotice(`${result.imported} retailer ${result.imported === 1 ? 'number added' : 'numbers added'}; ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'} skipped. No messages were sent.`)
    } catch (error) {
      onError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      onNotice('Retailer invite link copied.')
      onError('')
    } catch {
      onError('Clipboard access is unavailable. Copy the invite URL from the address field.')
    }
  }

  return <section className="supplier-onboarding">
    <header className="onboarding-heading">
      <div><span className="eyebrow"><SparklesIcon /> SUPPLIER SETUP</span><h2>Get your business ready in under 10 minutes</h2><p>Set up your profile, service area, and team—then bring your existing retailers onto OrderBridge.</p></div>
      <div className="onboarding-progress"><b>{completedCount} of {checklist.length}</b><span>setup steps complete</span><i><span style={{ width: `${completedCount / checklist.length * 100}%` }} /></i></div>
    </header>

    <section className="onboarding-checklist panel">
      <div className="onboarding-section-heading"><div><span className="onboarding-icon"><BadgeCheck size={18} /></span><div><h3>Your getting-started checklist</h3><p>Every step stays in your control.</p></div></div></div>
      <div className="onboarding-checklist-items">{checklist.map((item, index) => <article className={`onboarding-checklist-item ${item.complete ? 'complete' : ''}`} key={item.label}>
        <span className="onboarding-step-mark">{item.complete ? <Check size={14} /> : index + 1}</span><div><b>{item.label}</b><small>{item.complete ? 'Complete' : 'Ready when you are'}</small></div>
        <button className="text-button" onClick={item.onClick}>{item.complete ? 'Review' : item.action}<ArrowRight size={14} /></button>
      </article>)}</div>
    </section>

    <div className="onboarding-grid">
      <section className="panel onboarding-profile">
        <div className="onboarding-section-heading"><div><span className="onboarding-icon"><Building2 size={18} /></span><div><h3>Business profile &amp; coverage</h3><p>Help retailers confirm they’re ordering from the right wholesaler.</p></div></div></div>
        <form className="onboarding-form" onSubmit={saveProfile}>
          <label>Business / shop name<input id="supplier-profile-name" required maxLength={120} value={profileDraft.shopName} onChange={event => setProfileDraft(current => ({ ...current, shopName: event.target.value }))} /></label>
          <label>GSTIN <span className="onboarding-optional">optional</span><input maxLength={15} autoCapitalize="characters" value={profileDraft.gstin} onChange={event => { setGstinEdited(true); setProfileDraft(current => ({ ...current, gstin: event.target.value.toUpperCase() })) }} placeholder="15-character GSTIN" /><small className={profileDraft.gstin ? (hasValidGstinFormat ? 'onboarding-verified' : 'onboarding-invalid') : ''}>{profileDraft.gstin ? hasValidGstinFormat ? 'Format valid · not verified with GST portal' : gstinEdited ? 'Check GSTIN format' : 'Format not yet checked' : 'No government verification is performed in this prototype.'}</small></label>
          <label className="onboarding-full">Business address<textarea required rows="2" maxLength={400} value={profileDraft.address} onChange={event => setProfileDraft(current => ({ ...current, address: event.target.value }))} placeholder="Shop / warehouse, street, area, city, state" /></label>
          <label>Product categories<input value={categoryText} onChange={event => setCategoryText(event.target.value)} placeholder="Biscuits, cleaning, staples" /><small>Separate categories with commas.</small></label>
          <label>Brands carried<input value={brandText} onChange={event => setBrandText(event.target.value)} placeholder="Enter brands you carry" /><small>Separate brands with commas.</small></label>
          <label className="onboarding-full">Service pincodes<input value={pincodeText} onChange={event => setPincodeText(event.target.value)} placeholder="Enter service pincodes" /><small>Enter six-digit pincodes, separated by commas.</small></label>
          <fieldset className="onboarding-days onboarding-full"><legend>Delivery days</legend><div>{days.map(day => <label key={day}><input type="checkbox" checked={profileDraft.deliveryDays.includes(day)} onChange={event => setProfileDraft(current => ({ ...current, deliveryDays: event.target.checked ? [...current.deliveryDays, day] : current.deliveryDays.filter(value => value !== day) }))} /><span>{day}</span></label>)}</div></fieldset>
          <label>Order cut-off time<input type="time" value={profileDraft.cutoffTime} onChange={event => setProfileDraft(current => ({ ...current, cutoffTime: event.target.value }))} /></label>
          <div className="onboarding-photo-field"><span>Shop / product photos <small>{profileDraft.photos.length}/3 · stored only in demo memory</small></span><label className="button button-secondary"><Camera size={14} /> Add photos<input className="sr-only" type="file" accept="image/*" multiple onChange={addPhotos} /></label><div className="onboarding-photo-list">{profileDraft.photos.map((photo, index) => <span key={`${index}-${photo.slice(0, 30)}`}><img src={photo} alt={`Business photo ${index + 1}`} /><button type="button" aria-label={`Remove business photo ${index + 1}`} onClick={() => setProfileDraft(current => ({ ...current, photos: current.photos.filter((_, photoIndex) => photoIndex !== index) }))}><Trash2 size={12} /></button></span>)}</div></div>
          <button className="button button-primary onboarding-save" disabled={busy}><Check size={15} /> {busy ? 'Saving…' : 'Save business profile'}</button>
        </form>
        <p className="onboarding-demo-note"><ShieldCheck size={14} /> GSTIN is format-checked only. This demo does not perform government verification or delivery scheduling.</p>
      </section>

      <div className="onboarding-side-column">
        <section className="panel onboarding-invites">
          <div className="onboarding-section-heading"><div><span className="onboarding-icon"><QrCode size={18} /></span><div><h3>Invite your retailers</h3><p>Share a browser link—no app install needed.</p></div></div></div>
          <div className="onboarding-invite-body">
            {qr ? <img className="onboarding-qr" src={qr} alt="QR code for retailer connection link" /> : <div className="onboarding-qr onboarding-qr-loading"><QrCode size={28} /></div>}
            <div className="onboarding-invite-actions"><label>Retailer connection link<input readOnly value={inviteUrl} onFocus={event => event.target.select()} /></label><button className="button button-secondary" onClick={copyInvite}><Copy size={14} /> Copy link</button><a className="button button-primary" href={whatsappUrl} target="_blank" rel="noreferrer">Share on WhatsApp <ArrowRight size={14} /></a></div>
          </div>
          <p className="onboarding-demo-note"><ShieldCheck size={14} /> Link and QR open a demo connect page. WhatsApp only opens a prefilled message; it is not sent automatically.</p>
        </section>

        <section className="panel onboarding-retailers">
          <div className="onboarding-section-heading"><div><span className="onboarding-icon"><Users size={18} /></span><div><h3>Bring your existing retailers</h3><p>Import customers you already serve by mobile number.</p></div></div><b className="onboarding-count">{supplier?.retailers?.length || 0}</b></div>
          <form onSubmit={importRetailers}><label htmlFor="retailer-import-phones">Phone numbers <small>One per line or separated with commas · Indian mobile numbers</small></label><textarea id="retailer-import-phones" rows="3" value={retailerPhones} onChange={event => setRetailerPhones(event.target.value)} placeholder={'+91 98765 43210\n9876543211'} /><button className="button button-secondary" disabled={busy}><Upload size={14} /> Import numbers</button></form>
          {supplier?.retailers?.length ? <div className="onboarding-retailer-list">{supplier.retailers.map(retailer => <span key={retailer.id}>{retailer.phone}<small>Imported from existing contacts</small></span>)}</div> : <p className="onboarding-empty">Your existing customer list stays yours. Importing numbers does not message or invite anyone.</p>}
        </section>

        <section className="panel onboarding-staff">
          <div className="onboarding-section-heading"><div><span className="onboarding-icon"><UserPlus size={18} /></span><div><h3>Staff &amp; roles</h3><p>Plan who handles sales, dispatch, and accounts.</p></div></div></div>
          <form className="onboarding-staff-form" onSubmit={addStaff}><label>Name<input required maxLength={100} value={staffDraft.name} onChange={event => setStaffDraft(current => ({ ...current, name: event.target.value }))} placeholder="Staff member name" /></label><label>Phone<input required type="tel" value={staffDraft.phone} onChange={event => setStaffDraft(current => ({ ...current, phone: event.target.value }))} placeholder="Phone number" /></label><label>Role<select required value={staffDraft.role} onChange={event => setStaffDraft(current => ({ ...current, role: event.target.value }))}><option value="">Select role</option>{roles.map(role => <option value={role} key={role}>{role[0].toUpperCase() + role.slice(1)}</option>)}</select></label><button className="button button-secondary" disabled={busy}><UserPlus size={14} /> Add</button></form>
          <div className="onboarding-team-list">{(supplier?.staff || []).map(member => <article key={member.id}><span className="onboarding-team-avatar">{member.name.slice(0, 1).toUpperCase()}</span><div><b>{member.name}</b><small>{member.phone || 'Owner account'} · {member.role}</small></div>{member.role !== 'owner' && <button aria-label={`Remove ${member.name}`} disabled={busy} onClick={() => removeStaff(member.id)}><Trash2 size={14} /></button>}</article>)}</div>
          <p className="onboarding-demo-note"><Clock3 size={14} /> Roles are a demo roster only. Logins and permission enforcement are not enabled.</p>
        </section>
      </div>
    </div>
  </section>
}

function SparklesIcon() {
  return <span aria-hidden="true">✦</span>
}
