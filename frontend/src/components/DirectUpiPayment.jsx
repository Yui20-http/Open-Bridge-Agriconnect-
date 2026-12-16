import { useEffect, useState } from 'react'
import { ExternalLink, QrCode } from 'lucide-react'
import { formatINR } from '../data/mockData'

export function createUpiPaymentLink({ upiId, supplierName, amount, reference }) {
  if (!upiId || !/^[\w.-]{2,256}@[A-Za-z0-9.-]{2,64}$/.test(upiId) || !Number.isFinite(amount) || amount <= 0) return ''
  const params = new URLSearchParams({
    pa: upiId,
    pn: supplierName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: `Order ${reference}`,
  })
  return `upi://pay?${params.toString()}`
}

export default function DirectUpiPayment({ payment, supplierName, amount, reference }) {
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrError, setQrError] = useState('')
  const link = createUpiPaymentLink({ upiId: payment?.upiId, supplierName, amount, reference })

  useEffect(() => {
    let active = true
    setQrError('')
    if (!link) {
      setQrDataUrl('')
      return () => { active = false }
    }
    import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(link, { width: 180, margin: 1, color: { dark: '#263251', light: '#ffffff' } }))
      .then(dataUrl => { if (active) setQrDataUrl(dataUrl) })
      .catch(error => {
        console.error('Unable to generate the direct UPI QR code.', error)
        if (active) {
          setQrDataUrl('')
          setQrError('QR could not be generated. You can still open the UPI app link.')
        }
      })
    return () => { active = false }
  }, [link])

  if (!payment?.upiId) return <p className="upi-unavailable">Add a supplier UPI ID to create a direct payment QR. OrderBridge never receives or processes the payment.</p>
  if (!link) return <p className="upi-unavailable">A valid supplier UPI ID and outstanding amount are needed to create a payment link.</p>

  return <div className="direct-upi-payment">
    {qrDataUrl
      ? <img className="direct-upi-qr" src={qrDataUrl} alt={`UPI payment QR for ${formatINR(amount)} to ${supplierName}`} />
      : <span className="direct-upi-qr-placeholder" role="status"><QrCode size={22} />{qrError || 'Preparing QR…'}</span>}
    <div className="direct-upi-copy">
      <span className="khata-eyebrow">PAY THE SUPPLIER DIRECTLY</span>
      <b>{formatINR(amount)} due</b>
      <small>{payment.upiId}</small>
      <a className="button button-secondary" href={link}><ExternalLink size={14} /> Open UPI app</a>
      <small className="upi-note">Verify the recipient and amount in your UPI app. Payment happens outside OrderBridge.</small>
    </div>
  </div>
}
