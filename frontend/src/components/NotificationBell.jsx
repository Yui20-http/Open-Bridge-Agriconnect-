import { useEffect, useState } from 'react'
import { Bell, CheckCheck, Clock3 } from 'lucide-react'
import { apiClient } from '../api/client'
import './NotificationBell.css'

export default function NotificationBell({ recipient }) {
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const unreadCount = notifications.filter(item => !item.read).length

  useEffect(() => {
    let active = true
    async function refresh() {
      try {
        const data = await apiClient.demo.notifications(recipient)
        if (active) {
          setNotifications(data)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError.message)
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 6000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [recipient])

  async function markRead() {
    try {
      const data = await apiClient.demo.markNotificationsRead(recipient)
      setNotifications(data)
    } catch (readError) {
      setError(readError.message)
    }
  }

  return <div className="notification-menu">
    <button className="icon-button notification-button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <Bell size={18} />{unreadCount > 0 && <i>{unreadCount > 9 ? '9+' : unreadCount}</i>}
    </button>
    {open && <section className="notification-popover" aria-label="Notifications">
      <header><span><b>Notifications</b><small>{unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}</small></span><button className="mark-read-button" onClick={markRead} disabled={!unreadCount}><CheckCheck size={14} /> Mark read</button></header>
      {error && <p className="notification-error" role="alert">{error}</p>}
      {!notifications.length && !error && <div className="notification-empty"><Bell size={17} />Updates about quotes and orders will show here.</div>}
      <div className="notification-items">{notifications.slice(0, 8).map(item => <article key={item.id} className={`notification-item ${item.read ? '' : 'unread'}`}><span className="notification-dot" /><div><b>{item.title}</b><p>{item.detail}</p><small><Clock3 size={10} /> {new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small></div></article>)}</div>
    </section>}
  </div>
}
