import { createContext, useContext, useMemo, useState } from 'react'

const STORAGE_KEY = 'orderbridge-demo-role'
const PHONE_KEY = 'orderbridge-demo-phone'
const allowedRoles = ['buyer', 'supplier']
const DEMO_OTP = '123456'

const credentials = {
  buyer: { email: 'buyer@orderbridge.demo', password: 'Buyer@123' },
  supplier: { email: 'supplier@orderbridge.demo', password: 'Supplier@123' },
}

const DemoAuthContext = createContext(null)

function readRole() {
  const role = window.sessionStorage.getItem(STORAGE_KEY)
  return allowedRoles.includes(role) ? role : null
}

export function getDemoCredentials(role) {
  return credentials[role]
}

export function DemoAuthProvider({ children }) {
  const [role, setRole] = useState(readRole)
  const [phone, setPhone] = useState(() => window.sessionStorage.getItem(PHONE_KEY) || '')

  function signIn(nextRole, email, password) {
    const expected = credentials[nextRole]
    if (!expected || email.trim().toLowerCase() !== expected.email || password !== expected.password) {
      return false
    }
    window.sessionStorage.setItem(STORAGE_KEY, nextRole)
    window.sessionStorage.removeItem(PHONE_KEY)
    setRole(nextRole)
    setPhone('')
    return true
  }

  function signInWithPhone(value, code) {
    const digits = value.replace(/\D/g, '')
    const normalized = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits
    if (!/^[6-9]\d{9}$/.test(normalized) || code !== DEMO_OTP) return false
    const verifiedPhone = `+91${normalized}`
    window.sessionStorage.setItem(STORAGE_KEY, 'buyer')
    window.sessionStorage.setItem(PHONE_KEY, verifiedPhone)
    setRole('buyer')
    setPhone(verifiedPhone)
    return true
  }

  function signOut() {
    window.sessionStorage.removeItem(STORAGE_KEY)
    window.sessionStorage.removeItem(PHONE_KEY)
    setRole(null)
    setPhone('')
  }

  const value = useMemo(() => ({ role, phone, signIn, signInWithPhone, signOut }), [role, phone])
  return <DemoAuthContext.Provider value={value}>{children}</DemoAuthContext.Provider>
}

export function useDemoAuth() {
  const auth = useContext(DemoAuthContext)
  if (!auth) throw new Error('useDemoAuth must be used within DemoAuthProvider.')
  return auth
}
