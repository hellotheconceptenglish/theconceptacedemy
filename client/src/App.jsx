import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider } from './context/AuthContext.jsx';
import { SiteSettingsProvider } from './context/SiteSettingsContext.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// Public Pages (10 multipage routes)
import HomePage from './pages/HomePage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import ProgrammesPage from './pages/ProgrammesPage.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import VideoChapterPage from './pages/VideoChapterPage.jsx';
import MockTestsPage from './pages/MockTestsPage.jsx';
import AnnouncementsPage from './pages/AnnouncementsPage.jsx';
import AdmissionsPage from './pages/AdmissionsPage.jsx';
import ContactPage from './pages/ContactPage.jsx';

// Private Login Portals & Dashboards
import LoginPage from './pages/LoginPage.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

export default function App() {
  return (
    <HelmetProvider>
      <SiteSettingsProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/programmes" element={<ProgrammesPage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/videos/chapter/:chapterId" element={<VideoChapterPage />} />
              <Route path="/study-materials" element={<Navigate to="/courses#study-materials" replace />} />
              <Route path="/competitive-edge" element={<Navigate to="/programmes#competitive-edge" replace />} />
              <Route path="/mock-tests" element={<MockTestsPage />} />
              <Route path="/resources" element={<Navigate to="/courses" replace />} />
              <Route path="/results" element={<Navigate to="/mock-tests#achievements" replace />} />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route path="/admissions" element={<AdmissionsPage />} />
              <Route path="/contact" element={<ContactPage />} />

              {/* Auth Portals */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>

            {/* Dedicated Full-Viewport Protected Dashboard Workspaces */}
            <Route
              path="/student"
              element={
                <ProtectedRoute role="student">
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </SiteSettingsProvider>
    </HelmetProvider>
  );
}
