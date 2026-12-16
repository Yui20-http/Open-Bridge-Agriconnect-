import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, Camera, Check, ShieldCheck, Store } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useDemoAuth } from '../auth/DemoAuthContext'
import { Brand } from '../components/Shared'
import { apiClient } from '../api/client'
import { LanguageSelect, useLocale } from '../i18n/LocaleContext'
import { useDemoState } from '../hooks/useDemoState'
import './RetailerOnboarding.css'

const categories = ['Packaged foods', 'Biscuits & snacks', 'Personal care', 'Home cleaning', 'Beverages', 'Other']
const stages = ['stepPhone', 'stepProfile', 'stepSuppliers']

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('photoReadError'))
    reader.onload = () => {
      image.onerror = () => reject(new Error('invalidPhoto'))
      image.onload = () => {
        const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72)
        if (dataUrl.length > 58000) reject(new Error('photoTooLarge'))
        else resolve(dataUrl)
      }
      image.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export default function RetailerOnboarding() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const auth = useDemoAuth()
  const { t } = useLocale()
  const { state } = useDemoState(0)
  const invitedSupplierSlug = params.get('supplier') || ''
  const invitedSupplier = state?.suppliers?.find(item => item.slug === invitedSupplierSlug)
  const [stage, setStage] = useState(auth.role === 'buyer' && auth.phone ? 2 : 1)
  const [phone, setPhone] = useState(auth.phone || '')
  const [codeRequested, setCodeRequested] = useState(false)
  const [code, setCode] = useState('')
  const [shopName, setShopName] = useState(state?.retailerProfile?.shopName || '')
  const [address, setAddress] = useState(state?.retailerProfile?.address || '')
  const [pincode, setPincode] = useState(state?.retailerProfile?.pincode || '')
  const [gstin, setGstin] = useState(state?.retailerProfile?.gstin || '')
  const [selectedCategories, setSelectedCategories] = useState(state?.retailerProfile?.categories || [])
  const [photo, setPhoto] = useState('')
  const [supplierPhones, setSupplierPhones] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (stage !== 2 || !state?.retailerProfile) return
    setShopName(state.retailerProfile.shopName || '')
    setAddress(state.retailerProfile.address || '')
    setPincode(state.retailerProfile.pincode || '')
    setGstin(state.retailerProfile.gstin || '')
    setSelectedCategories(state.retailerProfile.categories || [])
  }, [stage, state])

  function showDemoCode() {
    const digits = phone.replace(/\D/g, '')
    const normalized = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      setError(t('phoneInvalid'))
      return
    }
    setError('')
    setCodeRequested(true)
  }

  function verifyPhone(event) {
    event.preventDefault()
    setError('')
    if (!auth.signInWithPhone(phone, code)) {
      setError(t('phoneVerifyError'))
      return
    }
    setStage(2)
    setMessage('')
  }

  function toggleCategory(category) {
    setSelectedCategories(items => items.includes(category)
      ? items.filter(item => item !== category)
      : [...items, category])
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.saveRetailerProfile({
        phone: auth.phone,
        shopName,
        address,
        pincode,
        gstin,
        categories: selectedCategories,
        photo,
      })
      setMessage(t('profileSaved'))
      if (invitedSupplierSlug && invitedSupplier) {
        await apiClient.demo.connectRetailerSuppliers({ phones: [], invitedSupplierSlug })
        navigate('/app', { replace: true })
        return
      }
      setStage(3)
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function connectSuppliers(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    const phones = supplierPhones.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean)
    try {
      const result = await apiClient.demo.connectRetailerSuppliers({ phones })
      const connected = result.suppliers.length
      const unmatched = result.unmatchedPhones.length
      setMessage([
        connected ? `${t('connectedCount')} ${connected}` : '',
        unmatched ? `${t('unmatchedNumbers')} ${result.unmatchedPhones.join(', ')}` : '',
      ].filter(Boolean).join(' '))
      setStage(4)
    } catch (connectError) {
      setError(connectError.message || t('connectError'))
    } finally {
      setSaving(false)
    }
  }

  async function skipSuppliers() {
    setSaving(true)
    setError('')
    try {
      await apiClient.demo.connectRetailerSuppliers({ phones: [] })
      setMessage('')
      setStage(4)
    } catch (connectError) {
      setError(connectError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handlePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    try {
      setPhoto(await resizePhoto(file))
    } catch (photoError) {
      setError(t(photoError.message))
    }
  }

  return <main className="retailer-onboarding">
    <header className="retailer-onboarding-header">
      <Link to="/" aria-label="OrderBridge home"><Brand /></Link>
      <LanguageSelect />
    </header>
    <div className="retailer-onboarding-layout">
      <section className="retailer-onboarding-intro">
        <span className="retailer-onboarding-kicker"><Store size={14} /> {t('onboardingKicker')}</span>
        <h1>{t('onboardingTitle')}</h1>
        <p>{t('onboardingIntro')}</p>
        <div className="retailer-onboarding-trust"><ShieldCheck size={16} /><span>{t('demoWorkspaceNotice')}</span></div>
      </section>
      <section className="retailer-onboarding-card" aria-label="Retailer onboarding">
        <div className="retailer-onboarding-steps">
          {stages.map((key, index) => <div className={`retailer-step ${stage >= index + 1 ? 'active' : ''}`} key={key}>
            <span>{stage > index + 1 ? <Check size={14} /> : index + 1}</span><b>{t(key)}</b>
          </div>)}
        </div>
        {stage === 1 && <form className="retailer-onboarding-form" onSubmit={verifyPhone}>
          <h2>{t('mobileNumber')}</h2>
          <label htmlFor="retailer-phone">{t('mobileNumber')}</label>
          <input id="retailer-phone" type="tel" autoComplete="tel" inputMode="tel" required value={phone} onChange={event => setPhone(event.target.value)} placeholder="+91 98765 43210" />
          <p className="retailer-form-hint">{t('demoCodeNote')}</p>
          {codeRequested && <div className="retailer-demo-otp" role="status"><b>{t('demoCode')}: 123456</b><span>{t('noSmsIdentity')}</span></div>}
          {codeRequested && <><label htmlFor="retailer-otp">{t('demoCode')}</label><input id="retailer-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" /></>}
          {error && <p className="retailer-form-error" role="alert">{error}</p>}
          {codeRequested
            ? <button className="button button-primary" type="submit">{t('verifyContinue')} <ArrowRight size={15} /></button>
            : <button className="button button-primary" type="button" onClick={showDemoCode}>{t('requestDemoCode')} <ArrowRight size={15} /></button>}
        </form>}
        {stage === 2 && <form className="retailer-onboarding-form" onSubmit={saveProfile}>
          <h2>{t('stepProfile')}</h2>
          <label htmlFor="retailer-shop-name">{t('shopName')}</label>
          <input id="retailer-shop-name" required maxLength={120} value={shopName} onChange={event => setShopName(event.target.value)} autoComplete="organization" />
          <label htmlFor="retailer-shop-address">{t('shopAddress')}</label>
          <textarea id="retailer-shop-address" required maxLength={400} rows={2} value={address} onChange={event => setAddress(event.target.value)} autoComplete="street-address" />
          <div className="retailer-form-row">
            <div><label htmlFor="retailer-pincode">{t('pincode')}</label><input id="retailer-pincode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pincode} onChange={event => setPincode(event.target.value.replace(/\D/g, ''))} autoComplete="postal-code" /></div>
            <div><label htmlFor="retailer-gstin">{t('optionalGstin')}</label><input id="retailer-gstin" maxLength={15} value={gstin} onChange={event => setGstin(event.target.value.toUpperCase())} /></div>
          </div>
          <label htmlFor="retailer-shop-photo">{t('shopPhoto')}</label>
          <div className="retailer-photo-control"><label htmlFor="retailer-shop-photo" className="retailer-photo-button"><Camera size={15} />{photo ? t('photoSelected') : t('choosePhoto')}</label><span>{t('photoHint')}</span></div>
          <input id="retailer-shop-photo" className="retailer-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} />
          <fieldset className="retailer-categories"><legend>{t('categories')}</legend><p>{t('categoriesHint')}</p><div>{categories.map(category => <label key={category} className={selectedCategories.includes(category) ? 'selected' : ''}><input type="checkbox" checked={selectedCategories.includes(category)} onChange={() => toggleCategory(category)} />{category}</label>)}</div></fieldset>
          {error && <p className="retailer-form-error" role="alert">{error}</p>}
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? t('saving') : t('continueToSuppliers')} <ArrowRight size={15} /></button>
        </form>}
        {stage === 3 && <form className="retailer-onboarding-form" onSubmit={connectSuppliers}>
          <h2>{t('supplierConnectTitle')}</h2>
          {invitedSupplier && <div className="retailer-invite-notice"><BadgeCheck size={17} /><span><b>{t('inviteDetected')}</b>{invitedSupplier.profile?.shopName || invitedSupplier.name} · {invitedSupplier.location}</span></div>}
          <label htmlFor="retailer-supplier-phones">{t('wholesalerPhones')}</label>
          <textarea id="retailer-supplier-phones" rows={4} value={supplierPhones} onChange={event => setSupplierPhones(event.target.value)} placeholder="+91 98765 43210&#10;+91 98765 43211" />
          <p className="retailer-form-hint">{t('wholesalerPhoneHint')}</p>
          {error && <p className="retailer-form-error" role="alert">{error}</p>}
          {message && <p className="retailer-form-message" role="status">{message}</p>}
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? t('connecting') : t('connectAndFinish')} <ArrowRight size={15} /></button>
          <button className="retailer-skip-button" type="button" onClick={skipSuppliers} disabled={saving}>{t('skipSupplier')}</button>
        </form>}
        {stage === 4 && <div className="retailer-onboarding-form retailer-onboarding-complete" role="status">
          <span className="retailer-complete-icon"><Check size={23} /></span>
          <h2>{t('onboardingComplete')}</h2>
          <p>{t('checklistIntro')}</p>
          {message && <div className="retailer-form-message">{message}</div>}
          <Link className="button button-primary" to="/app">{t('onboardingChecklist')} <ArrowRight size={15} /></Link>
        </div>}
        <p className="retailer-onboarding-footnote"><ShieldCheck size={14} /> You remain in control. No order is placed and no external message is sent.</p>
      </section>
    </div>
    <footer className="retailer-onboarding-footer"><Link to="/login"><ArrowLeft size={13} /> {t('backToLogin')}</Link><span>OrderBridge AI · Mumbai</span></footer>
  </main>
}
