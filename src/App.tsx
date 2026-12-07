import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Layout from '@/components/Layout'
import { useStore } from '@/store/useStore'
import { AuthPage, ResetPage } from '@/pages/Auth'
import { initAuth, useAuth } from '@/store/useAuth'
import Welcome from '@/pages/Welcome'
import HomePage from '@/pages/Home'
import { GarageList, VehicleForm } from '@/pages/Garage'
import { HistoryList, HistoryDetail } from '@/pages/History'
import Plan from '@/pages/Plan'
import Notifications from '@/pages/Notifications'
import { ProfilePage, Appearance, NotificationSettings, Chargers, Tariffs } from '@/pages/Settings'
import { Install, Help, Feedback, Privacy, About } from '@/pages/Info'

function Guard({ children }: { children: React.ReactNode }) {
  const hasProfile = useStore((s) => !!s.profile)
  return hasProfile ? <>{children}</> : <Navigate to="/welcome" replace />
}

const ChargePage = lazy(() => import('@/pages/Charge').then((m) => ({ default: m.ChargePage })))
const ActivePage = lazy(() => import('@/pages/Charge').then((m) => ({ default: m.ActivePage })))
const Analytics = lazy(() => import('@/pages/Analytics'))

function AuthBridge() {
  const nav = useNavigate()
  const recovery = useAuth((s) => s.recovery)
  useEffect(() => {
    initAuth()
  }, [])
  useEffect(() => {
    if (recovery) nav('/auth/reset', { replace: true })
  }, [recovery, nav])
  return null
}

export default function App() {
  const hasProfile = useStore((s) => !!s.profile)
  const hasVehicle = useStore((s) => s.vehicles.length > 0)
  return (
    <Suspense
      fallback={
        <p className="p-8 text-center text-muted" role="status">
          Yükleniyor…
        </p>
      }
    >
      <AuthBridge />
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/reset" element={<ResetPage />} />
        <Route
          path="/welcome"
          element={
            hasProfile ? (
              <Navigate to={hasVehicle ? '/' : '/garage/new?first=1'} replace />
            ) : (
              <Welcome />
            )
          }
        />
        <Route
          element={
            <Guard>
              <Layout />
            </Guard>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="garage" element={<GarageList />} />
          <Route path="garage/new" element={<VehicleForm />} />
          <Route path="garage/:id" element={<VehicleForm />} />
          <Route path="charge" element={<ChargePage />} />
          <Route path="charge/active/:id" element={<ActivePage />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="history" element={<HistoryList />} />
          <Route path="history/:id" element={<HistoryDetail />} />
          <Route path="plan" element={<Plan />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/appearance" element={<Appearance />} />
          <Route path="profile/notifications" element={<NotificationSettings />} />
          <Route path="chargers" element={<Chargers />} />
          <Route path="tariffs" element={<Tariffs />} />
          <Route path="install" element={<Install />} />
          <Route path="help" element={<Help />} />
          <Route path="feedback" element={<Feedback />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
