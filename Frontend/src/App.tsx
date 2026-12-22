import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { BrandLogo } from './components/common/BrandLogo';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { LandingPage } from './pages/LandingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';

function DashboardStepPlaceholder() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mint-surface px-4 text-center">
      <div className="fintara-card max-w-md p-8">
        <BrandLogo to="/dashboard" />
        <h2 className="mt-5 text-xl font-semibold text-zinc-900">
          Dashboard Workspace (Step 3)
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          Authentication is live! Your full Fintara sidebar, KPI cards, and charts will
          be built in Step 3.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/profile"
            className="inline-flex items-center rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest-hover"
          >
            Profile Settings
          </Link>
          <Link
            to="/"
            className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardStepPlaceholder />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
