import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';
import { PublicLayout } from './layouts/PublicLayout.jsx';
import { AdminLoginPage } from './pages/AdminLoginPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { SubmitFeedbackPage } from './pages/SubmitFeedbackPage.jsx';
import { TrackFeedbackPage } from './pages/TrackFeedbackPage.jsx';
import { AnalyticsPage } from './pages/admin/AnalyticsPage.jsx';
import { FeedbackDetailPage } from './pages/admin/FeedbackDetailPage.jsx';
import { FeedbackListPage } from './pages/admin/FeedbackListPage.jsx';
import { HighPriorityPage } from './pages/admin/HighPriorityPage.jsx';
import { OverviewPage } from './pages/admin/OverviewPage.jsx';
import { ReportsPage } from './pages/admin/ReportsPage.jsx';
import { SettingsPage } from './pages/admin/SettingsPage.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Customer Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/submit" element={<SubmitFeedbackPage />} />
              <Route path="/track" element={<TrackFeedbackPage />} />
            </Route>

            {/* Admin Auth */}
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Protected Admin Console */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="feedback" element={<FeedbackListPage />} />
              <Route path="feedback/:id" element={<FeedbackDetailPage />} />
              <Route path="high-priority" element={<HighPriorityPage />} />
              <Route
                path="pending-analysis"
                element={<FeedbackListPage forcedStatus="Pending Analysis" />}
              />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            className:
              '!bg-white !text-slate-900 !border !border-slate-200 !shadow-lg dark:!bg-slate-900 dark:!text-slate-100 dark:!border-slate-800 text-sm',
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
