import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/Shared'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import NewOrder from './pages/NewOrder'
import QuoteComparison from './pages/QuoteComparison'
import ApproveOrder from './pages/ApproveOrder'
import Supplier from './pages/Supplier'
import Settings from './pages/Settings'
import Messages from './pages/Messages'
import SupplierInvite from './pages/SupplierInvite'
import Login from './pages/Login'
import Platform from './pages/Platform'
import RetailerOnboarding from './pages/RetailerOnboarding'
import RequireDemoRole from './components/RequireDemoRole'

function Wrapped({ children }) {
  return <RequireDemoRole role="buyer"><AppLayout>{children}</AppLayout></RequireDemoRole>
}

function SupplierWorkspace() {
  return <RequireDemoRole role="supplier"><Supplier /></RequireDemoRole>
}

export default function App() {
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Login />} />
    <Route path="/onboarding" element={<RetailerOnboarding />} />
    <Route path="/app" element={<Wrapped><Dashboard /></Wrapped>} />
    <Route path="/app/new-order" element={<Wrapped><NewOrder /></Wrapped>} />
    <Route path="/app/rfq/:id" element={<Wrapped><QuoteComparison /></Wrapped>} />
    <Route path="/rfq/:id" element={<Wrapped><QuoteComparison /></Wrapped>} />
    <Route path="/app/approve/:id" element={<Wrapped><ApproveOrder /></Wrapped>} />
    <Route path="/app/orders" element={<Wrapped><Dashboard showOrders /></Wrapped>} />
    <Route path="/app/suppliers" element={<Wrapped><Supplier retailer /></Wrapped>} />
    <Route path="/app/messages" element={<Wrapped><Messages /></Wrapped>} />
    <Route path="/app/settings" element={<Wrapped><Settings /></Wrapped>} />
    <Route path="/app/platform" element={<Wrapped><Platform /></Wrapped>} />
    <Route path="/supplier" element={<SupplierWorkspace />} />
    <Route path="/connect/:supplierSlug" element={<SupplierInvite />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
