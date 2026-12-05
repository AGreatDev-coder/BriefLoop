import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { UserRole } from '../api/types';
import { useAppStore } from '../store/useAppStore';

interface Props {
  role: UserRole;
  children: React.ReactNode;
}

export function RequireRole({ role, children }: Props) {
  const { session, signOut } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();

  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (session.role !== role) {
    const expectedLabel = role === 'builder' ? 'builders' : 'clients';
    const currentLabel = session.role === 'builder' ? 'a builder' : 'a client';
    const homePath = session.role === 'builder' ? '/app' : '/client';

    return (
      <div
        data-surface="sand"
        className="min-h-screen bg-sand-100 text-cobalt-800 flex items-center justify-center p-6"
      >
        <div className="paper-sheet p-8 max-w-md w-full space-y-4">
          <h1 className="font-display text-2xl font-bold text-cobalt-800">
            Wrong workspace for your account
          </h1>
          <p className="text-[16px] text-cobalt-800">
            This page is for {expectedLabel}. You are logged in as {currentLabel}.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(homePath)}
              className="min-h-[44px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
            >
              Go to my projects
            </button>
            <button
              type="button"
              onClick={() => {
                signOut();
                navigate('/login');
              }}
              className="min-h-[44px] px-5 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
