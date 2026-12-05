import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

export default function AccountMenu() {
  const { session, signOut, switchRole } = useAppStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!session) return null;

  const isBuilder = session.role === 'builder';
  const targetRole = isBuilder ? 'client' : 'builder';

  const handleSwitchRole = async () => {
    setOpen(false);
    await switchRole(targetRole);
    navigate(targetRole === 'builder' ? '/app' : '/client');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="min-h-[40px] px-3.5 border border-sand-50/70 text-sand-50 text-[14px] font-medium hover:bg-sand-50 hover:text-cobalt-800 cursor-pointer"
      >
        {isBuilder ? 'Builder' : 'Client'}: {session.name}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-60 bg-sand-50 text-cobalt-800 border-2 border-cobalt-800 shadow-paper z-50 p-1.5 space-y-1">
          <div className="px-3 py-1.5 border-b border-sand-400 text-[12px] font-mono uppercase tracking-wider text-cobalt-800/80">
            Active Role: {session.role}
          </div>

          {isBuilder ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/app');
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Builder Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/app/profile');
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Edit Builder Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/builders/${session.userId}`);
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Preview Public Profile
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/client');
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Client Workspace
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/client/profile');
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Edit Client Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(`/clients/${session.userId}`);
                }}
                className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
              >
                Preview Public Profile
              </button>
            </>
          )}

          <div className="border-t border-sand-400 pt-1">
            <button
              type="button"
              onClick={handleSwitchRole}
              className="w-full text-left min-h-[38px] px-3 text-[13px] font-mono uppercase tracking-wider text-cobalt-950 font-semibold hover:bg-sand-200 cursor-pointer"
            >
              Switch to {targetRole === 'builder' ? 'Builder' : 'Client'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/login');
              }}
              className="w-full text-left min-h-[38px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
            >
              Switch account
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                signOut();
                navigate('/login');
              }}
              className="w-full text-left min-h-[38px] px-3 text-[14px] text-terracotta-700 hover:bg-sand-200 cursor-pointer"
            >
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
