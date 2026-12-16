import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { DemoAuthProvider } from './auth/DemoAuthContext'
import { LocaleProvider } from './i18n/LocaleContext'
import './styles.css'
import './motion.css'
import './responsive-layout.css'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/offline-catalogue.js').catch(error => {
      console.error('Offline catalogue support could not be registered:', error)
    })
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <DemoAuthProvider>
        <LocaleProvider>
          <App />
        </LocaleProvider>
      </DemoAuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
