import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

export default function AccountMenu() {
  const { session, signOut } = useAppStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!session) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="min-h-[40px] px-3.5 border border-sand-50/70 text-sand-50 text-[14px] font-medium hover:bg-sand-50 hover:text-cobalt-800 cursor-pointer"
      >
        Account: {session.name}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-52 bg-sand-50 text-cobalt-800 border-2 border-cobalt-800 shadow-paper z-50 p-1.5 space-y-1">
          <div className="px-3 py-1.5 border-b border-sand-400 text-[13px] text-cobalt-800/80">
            Signed in as {session.role}
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/login');
            }}
            className="w-full text-left min-h-[40px] px-3 text-[14px] hover:bg-sand-200 cursor-pointer"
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
            className="w-full text-left min-h-[40px] px-3 text-[14px] text-terracotta-700 hover:bg-sand-200 cursor-pointer"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
