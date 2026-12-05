import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import Layout from './components/Layout.tsx'
import Home from './pages/Home.tsx'
import TelemetryLookup from './pages/TelemetryLookup.tsx'
import NotFound from './pages/NotFound.tsx'

// Charts are heavy; only load them when someone views a session.
const TelemetrySession = lazy(() => import('./pages/TelemetrySession.tsx'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="telemetry" element={<TelemetryLookup />} />
          <Route
            path="telemetry/:code"
            element={
              <Suspense fallback={null}>
                <TelemetrySession />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
