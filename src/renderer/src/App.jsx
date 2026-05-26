import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'

const BulkEntry = lazy(() => import('./pages/BulkEntry'))
const Accounts = lazy(() => import('./pages/Accounts'))
const History = lazy(() => import('./pages/History'))
const Forecast = lazy(() => import('./pages/Forecast'))
const FI = lazy(() => import('./pages/FI'))
const People = lazy(() => import('./pages/People'))

export default function App() {
  return (
    <div className="flex flex-col h-screen bg-chrome text-bark overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-cream">
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/bulk" element={<BulkEntry />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/history" element={<History />} />
              <Route path="/forecast" element={<Forecast />} />
              <Route path="/fi" element={<FI />} />
              <Route path="/people" element={<People />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
