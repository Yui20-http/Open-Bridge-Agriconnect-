import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, BellRing, Check, FileSpreadsheet, IndianRupee, Save, WalletCards } from 'lucide-react'
import { apiClient } from '../api/client'
import { formatINR } from '../data/mockData'
import DirectUpiPayment from './DirectUpiPayment'
import './SupplierKhata.css'

const today = () => new Date().toISOString().slice(0, 10)
const formatDate = value => value
  ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  : '—'

function paymentStatus(paidAmount, total, dueDate) {
  if (paidAmount >= total) return 'Received'
  if (paidAmount > 0) return 'Partial'
  if (!dueDate) return 'Pending'
  if (dueDate < today()) return 'Overdue'
  if (dueDate === today()) return 'Due today'
  return 'Pending'
}

function csvCell(value) {
  let text = String(value ?? '')
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

function downloadFile(contents, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function SupplierKhata({ order, supplier, refresh, onError, onNotice }) {
  const payment = order?.payment || { paidAmount: null, creditLimit: null, dueDate: '', upiId: '', lastReminderAt: null }
  const quote = order?.quotes?.find(item => item.id === supplier?.slug)
  const total = quote?.total || 0
  const activeForSupplier = Boolean(order?.chosenSupplier?.slug === supplier?.slug && total)
  const receivedAmount = Number(payment.paidAmount || 0)
  const balance = Math.max(0, total - receivedAmount)
  const [paidAmount, setPaidAmount] = useState(payment.paidAmount == null ? '' : String(payment.paidAmount))
  const [creditLimit, setCreditLimit] = useState(payment.creditLimit == null ? '' : String(payment.creditLimit))
  const [dueDate, setDueDate] = useState(payment.dueDate || '')
  const [upiId, setUpiId] = useState(payment.upiId || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setPaidAmount(payment.paidAmount == null ? '' : String(payment.paidAmount))
    setCreditLimit(payment.creditLimit == null ? '' : String(payment.creditLimit))
    setDueDate(payment.dueDate || '')
    setUpiId(payment.upiId || '')
  }, [payment.paidAmount, payment.creditLimit, payment.dueDate, payment.upiId])

  const activeInvoice = useMemo(() => {
    if (!activeForSupplier) return null
    const outstanding = Math.max(0, total - receivedAmount)
    return {
      id: order.invoice?.invoiceNumber || order.reference,
      retailer: order.retailerName,
      date: order.invoice?.invoiceDate || order.createdAt?.slice(0, 10),
      due: payment.dueDate,
      total,
      paid: receivedAmount,
      balance: outstanding,
      status: paymentStatus(receivedAmount, total, payment.dueDate),
      current: true,
    }
  }, [activeForSupplier, order, receivedAmount, payment.dueDate, total])

  const invoices = useMemo(() => activeInvoice ? [activeInvoice] : [], [activeInvoice])

  const outstandingTotal = invoices.reduce((sum, invoice) => sum + invoice.balance, 0)
  const limitExceeded = activeInvoice && payment.creditLimit != null && balance > payment.creditLimit
  const reminderSentAt = payment.lastReminderAt ? Date.parse(payment.lastReminderAt) : 0
  const reminderCoolingDown = reminderSentAt > Date.now() - 24 * 60 * 60 * 1000
  const reminderReadyAt = reminderCoolingDown
    ? new Date(reminderSentAt + 24 * 60 * 60 * 1000).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' })
    : ''

  async function savePayment(event) {
    event.preventDefault()
    if (!activeForSupplier) return
    setSaving(true)
    onError('')
    try {
      await apiClient.demo.updatePayment(order.id, supplier.slug, {
        paidAmount: Number(paidAmount),
        creditLimit: Number(creditLimit),
        dueDate,
        upiId: upiId.trim(),
      })
      await refresh()
      onNotice('Khata entry updated. No payment was collected.')
    } catch (error) {
      onError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function prepareReminder() {
    if (!activeForSupplier) return
    setSaving(true)
    onError('')
    try {
      await apiClient.demo.updatePayment(order.id, supplier.slug, { reminder: true })
      await refresh()
      onNotice('A polite reminder was recorded. No WhatsApp or SMS was sent.')
    } catch (error) {
      onError(error.message)
    } finally {
      setSaving(false)
    }
  }

  function exportExcelCsv() {
    const headers = ['Invoice / Order', 'Retailer', 'Issued', 'Due date', 'Invoice amount (INR)', 'Received (INR)', 'Outstanding (INR)', 'Status']
    const rows = invoices.map(invoice => [invoice.id, invoice.retailer, invoice.date, invoice.due, invoice.total, invoice.paid, invoice.balance, invoice.status])
    downloadFile([headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n'), 'orderbridge-khata.csv', 'text/csv;charset=utf-8')
  }

  if (!supplier) return null

  return <section className="supplier-khata-card" aria-labelledby="supplier-khata-title">
    <header className="khata-heading">
      <div><span className="eyebrow"><WalletCards size={13} /> CREDIT &amp; RECEIVABLES</span><h3 id="supplier-khata-title">Shared khata ledger</h3><p>Track due dates and payment entries. UPI goes directly to your account; OrderBridge never handles money.</p></div>
      <button type="button" className="button button-secondary khata-export" onClick={exportExcelCsv}><FileSpreadsheet size={14} /> Export Excel CSV</button>
    </header>

    <div className="khata-summary" aria-label="Receivables summary">
      <div><span><IndianRupee size={13} /> Open receivables</span><b>{formatINR(outstandingTotal)}</b><small>From this supplier’s approved order</small></div>
      <div><span><WalletCards size={13} /> Active order balance</span><b>{activeForSupplier ? formatINR(balance) : '—'}</b><small>{activeForSupplier ? order.retailerName : 'Approve an order to start tracking'}</small></div>
      <div><span><BellRing size={13} /> Reminder cadence</span><b>Once per 24 hours</b><small>Draft-only in this prototype</small></div>
    </div>

    {activeForSupplier ? <>
      <form className="khata-form" onSubmit={savePayment}>
        <div className="khata-form-heading"><div><b>{order.retailerName}</b><small>{order.reference} · {order.invoice?.invoiceNumber || 'Invoice not added'} · Order total {formatINR(total)}</small></div><span className={`receivable-status ${paymentStatus(receivedAmount, total, payment.dueDate).toLowerCase().replaceAll(' ', '-')}`}>{paymentStatus(receivedAmount, total, payment.dueDate)}</span></div>
        <p className="khata-verification-note">Record only amounts you have verified in your own bank or UPI app. The demo cannot confirm transfers.</p>
        <div className="khata-fields">
          <label>Amount received (Rs)<input required type="number" min="0" max={total} step="0.01" value={paidAmount} onChange={event => setPaidAmount(event.target.value)} placeholder="Enter verified amount" /></label>
          <label>Payment due date<input required type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></label>
          <label>Retailer credit limit (Rs)<input required type="number" min="0" max="100000000" step="1" value={creditLimit} onChange={event => setCreditLimit(event.target.value)} placeholder="Enter limit" /></label>
          <label>Supplier UPI ID<input autoComplete="off" maxLength="320" value={upiId} onChange={event => setUpiId(event.target.value)} placeholder="yourname@bank" /></label>
        </div>
        <div className="khata-form-actions"><span>Outstanding <b>{formatINR(balance)}</b></span><button className="button button-primary" disabled={saving || Number(paidAmount) > total}><Save size={14} /> {saving ? 'Saving…' : 'Save khata entry'}</button></div>
      </form>

      {limitExceeded && <div className="khata-credit-alert" role="alert"><AlertTriangle size={16} /><span><b>Credit limit exceeded</b><small>{formatINR(balance)} outstanding is above this retailer’s {formatINR(Number(payment.creditLimit))} limit.</small></span></div>}

      <div className="khata-payment-row">
        <DirectUpiPayment payment={payment} supplierName={supplier.name} amount={balance} reference={order.reference} />
        <aside className="khata-reminder">
          <span className="khata-eyebrow">POLITE PAYMENT REMINDER</span>
          <p>“Hi {order.retailerName}, a friendly reminder that {formatINR(balance)} for {order.reference} is due {formatDate(payment.dueDate)}. Please let us know if you’ve already paid. Thank you!”</p>
          <button type="button" className="button button-secondary" disabled={saving || balance <= 0 || reminderCoolingDown} onClick={prepareReminder}><BellRing size={14} /> {reminderCoolingDown ? 'Reminder rate-limited' : 'Record reminder'}</button>
          {reminderCoolingDown && <small>Available again {reminderReadyAt}. No message is sent by this demo.</small>}
        </aside>
      </div>
    </> : <div className="khata-empty"><WalletCards size={19} /><span><b>No approved order for this supplier</b><small>After retailer approval, update payment, due date, credit limit, and UPI details here.</small></span></div>}

    <div className="khata-table-wrap"><table className="khata-table"><thead><tr><th>INVOICE / ORDER</th><th>RETAILER</th><th>ISSUED</th><th>DUE</th><th>TOTAL</th><th>RECEIVED</th><th>BALANCE</th><th>STATUS</th></tr></thead><tbody>
      {invoices.map(invoice => <tr key={`${invoice.current ? 'live' : 'sample'}-${invoice.id}`}><td><b>{invoice.id}</b>{invoice.current && <small>Shared order</small>}</td><td>{invoice.retailer}</td><td>{formatDate(invoice.date)}</td><td>{formatDate(invoice.due)}</td><td>{formatINR(invoice.total)}</td><td>{formatINR(invoice.paid)}</td><td className="khata-balance">{formatINR(invoice.balance)}</td><td><span className={`receivable-status ${invoice.status.toLowerCase().replaceAll(' ', '-')}`}>{invoice.status}</span></td></tr>)}
      {!invoices.length && <tr><td className="khata-empty-row" colSpan="8">No approved invoices yet. The ledger will fill from your orders.</td></tr>}
    </tbody></table></div>
    <p className="khata-disclaimer"><Check size={13} /> “Save khata entry” records amounts only. Reminders are not sent, UPI transfers happen directly between retailer and supplier, and the CSV can be used to prepare an accountant or Tally import.</p>
  </section>
}
