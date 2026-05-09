import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import { ParametresProvider } from './context/ParametresContext'
import ParametresPage from './pages/ParametresPage'
import AppLayout from './components/layout/AppLayout'
import LoginPage from './pages/LoginPage'
import JournalPage from './pages/JournalPage'
import TiersPage from './pages/TiersPage'
import UsersPage from './pages/UsersPage'
import LogementsPage from './pages/logements/LogementsPage'
import ReservationDetailPage from './pages/logements/ReservationDetailPage'
import VoituresPage from './pages/voitures/VoituresPage'
import LocationDetailPage from './pages/voitures/LocationDetailPage'

export default function App() {
  return (
    <AuthProvider>
      <ParametresProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{ duration: 4000, style: { fontSize: '0.875rem' } }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<JournalPage />} />
            <Route path="tiers" element={<TiersPage />} />
            <Route path="logements" element={<LogementsPage />} />
            <Route path="logements/reservations/:id" element={<ReservationDetailPage />} />
            <Route path="voitures" element={<VoituresPage />} />
            <Route path="voitures/locations/:id" element={<LocationDetailPage />} />
            <Route path="admin/users" element={<UsersPage />} />
            <Route path="parametres" element={<ParametresPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </ParametresProvider>
    </AuthProvider>
  )
}
