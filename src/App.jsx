import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CalmModeProvider } from './context/CalmModeContext';
import { PaperPenCursor } from './components/PaperPrimitives';
import PaperNotice from './components/PaperNotice';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import NewBriefPage from './pages/NewBriefPage';
import ProjectWorkspacePage from './pages/ProjectWorkspacePage';

export default function App() {
  return (
    <CalmModeProvider>
      <BrowserRouter>
        <div className="global-grain print:hidden" aria-hidden="true" />
        <PaperPenCursor />
        <PaperNotice />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<DashboardPage />} />
          <Route path="/app/new" element={<NewBriefPage />} />
          <Route path="/app/p/:id" element={<ProjectWorkspacePage />} />
          <Route path="/c/:token" element={<ProjectWorkspacePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CalmModeProvider>
  );
}
