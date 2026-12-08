import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { apiClient } from './api/client';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ToastContext';
import { AchievementsPage } from './pages/AchievementsPage';
import { ChroniclesPage } from './pages/ChroniclesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { TermsPage } from './pages/TermsPage';

export function App() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getAuthMe()
      .then((res) => {
        setUsername(res.authenticated ? res.username : null);
      })
      .catch(() => {
        setUsername(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);
  async function handleLogout() {
    await apiClient.logout();
    setUsername(null);
  }
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center rpg-muted font-rpg tracking-widest uppercase text-xs">
        Connecting to the Adventurer&apos;s Guild...
      </div>
    );
  }

  return (
    <ToastProvider>
      <BrowserRouter>
      <Routes>
        <Route element={<Layout username={username} onLogout={handleLogout} />}>
          <Route
            path="/"
            element={username ? <Navigate to="/dashboard" replace /> : <HomePage />}
          />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route
            path="/login"
            element={
              username ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <LoginPage onLoginSuccess={(user) => setUsername(user)} />
              )
            }
          />
          <Route
            path="/register"
            element={
              username ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <RegisterPage onAuthSuccess={(user) => setUsername(user)} />
              )
            }
          />
          <Route
            path="/dashboard"
            element={username ? <DashboardPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/inventory"
            element={username ? <InventoryPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/chronicles"
            element={username ? <ChroniclesPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/achievements"
            element={username ? <AchievementsPage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/profile"
            element={username ? <ProfilePage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="*"
            element={<NotFoundPage isAuthenticated={Boolean(username)} />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
