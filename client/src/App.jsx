import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { CalmModeProvider } from './context/CalmModeContext';
import { PaperPenCursor } from './components/PaperPrimitives';
import PaperNotice from './components/PaperNotice';
import { RequireRole } from './components/RouteGuards';
import { isHttpApiMode } from './api';
import { authApi } from './api/auth';
import { useAppStore } from './store/useAppStore';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import InvitePage from './pages/InvitePage';
import ForgotPage from './pages/ForgotPage';
import DashboardPage from './pages/DashboardPage';
import BuilderProfilePage from './pages/BuilderProfilePage';
import PublicBuilderProfilePage from './pages/PublicBuilderProfilePage';
import ClientDashboardPage from './pages/ClientDashboardPage';
import ClientProfilePage from './pages/ClientProfilePage';
import PublicClientProfilePage from './pages/PublicClientProfilePage';
import NewBriefPage from './pages/NewBriefPage';
import ProjectWorkspacePage from './pages/ProjectWorkspacePage';

function LegacyClientRedirect() {
  const { token } = useParams();
  return <Navigate to={`/invite/${token || ''}`} replace />;
}

export default function App() {
  const { sessionReady, restoreSession } = useAppStore();

  useEffect(() => {
    if (isHttpApiMode) {
      restoreSession();
    } else {
      const isDemo = import.meta.env?.VITE_DEMO_MODE !== 'false';
      if (isDemo) {
        authApi.ensureDemoSeed();
      }
    }
  }, [restoreSession]);

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-sand-100 text-cobalt-800 flex items-center justify-center font-mono text-xs uppercase tracking-widest">
        Restoring session...
      </div>
    );
  }

  return (
    <CalmModeProvider>
      <BrowserRouter>
        <div className="global-grain print:hidden" aria-hidden="true" />
        <PaperPenCursor />
        <PaperNotice />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/forgot" element={<ForgotPage />} />
          <Route path="/c/:token" element={<LegacyClientRedirect />} />

          <Route
            path="/app"
            element={
              <RequireRole role="builder">
                <DashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/app/profile"
            element={
              <RequireRole role="builder">
                <BuilderProfilePage />
              </RequireRole>
            }
          />
          <Route
            path="/app/new"
            element={
              <RequireRole role="builder">
                <NewBriefPage />
              </RequireRole>
            }
          />
          <Route
            path="/app/p/:id"
            element={
              <RequireRole role="builder">
                <ProjectWorkspacePage />
              </RequireRole>
            }
          />

          <Route
            path="/client"
            element={
              <RequireRole role="client">
                <ClientDashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/client/profile"
            element={
              <RequireRole role="client">
                <ClientProfilePage />
              </RequireRole>
            }
          />
          <Route
            path="/builders/:builderId"
            element={<PublicBuilderProfilePage />}
          />
          <Route
            path="/clients/:clientId"
            element={<PublicClientProfilePage />}
          />
          <Route
            path="/client/p/:id"
            element={
              <RequireRole role="client">
                <ProjectWorkspacePage />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CalmModeProvider>
  );
}
