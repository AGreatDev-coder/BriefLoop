import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { authApi, InviteDetails } from '../api/auth';
import { useAppStore } from '../store/useAppStore';

export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { refreshSession } = useAppStore();

  const [details, setDetails] = useState<InviteDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    authApi.getInvite(token).then((d) => {
      setDetails(d);
      if (d?.invite.name) setName(d.invite.name);
      setLoading(false);
    });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSubmitting(true);
    try {
      const { projectId } = await authApi.acceptInvite({
        token,
        name,
        password,
        keepLoggedIn: true,
      });
      refreshSession();
      navigate(`/client/p/${projectId}`, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not accept invite.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-sand-100 flex items-center justify-center p-6 text-[16px] text-cobalt-800">
        Checking invite...
      </div>
    );
  }

  if (!details || details.invite.status !== 'pending') {
    return (
      <div
        data-surface="sand"
        className="min-h-screen bg-sand-100 text-cobalt-800 flex items-center justify-center p-6"
      >
        <div className="paper-sheet p-8 max-w-md w-full space-y-4">
          <h1 className="font-display text-2xl font-bold text-cobalt-800">Invite unavailable</h1>
          <p className="text-[16px] text-cobalt-800">
            This invite is no longer valid. Ask your builder for a new one.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center min-h-[44px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium"
          >
            Go to Log in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 py-10 px-4 flex items-center justify-center"
    >
      <div className="w-full max-w-md bg-sand-50 border border-sand-400 shadow-paper p-6 sm:p-8 space-y-5">
        <div>
          <p className="text-[14px] font-semibold text-terracotta-700">Project invite</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-cobalt-800">
            {details.builderName} invited you to {details.projectTitle}.
          </h1>
          <p className="mt-2 text-[15px] text-cobalt-800">
            {details.hasExistingAccount
              ? `You already have an account (${details.invite.email}). Log in to join.`
              : `Set a password for ${details.invite.email} to open your project.`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {!details.hasExistingAccount && (
            <div>
              <label htmlFor="inv-name" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
                Your name
              </label>
              <input
                id="inv-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px] text-cobalt-800"
              />
            </div>
          )}

          <div>
            <label htmlFor="inv-pass" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
              Password
            </label>
            <div className="flex gap-2">
              <input
                id="inv-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete={details.hasExistingAccount ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="At least 8 characters"
                className="flex-1 min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px] text-cobalt-800"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="min-h-[44px] px-4 border-2 border-cobalt-800 bg-sand-100 text-cobalt-800 text-[14px] font-medium cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[14px] font-medium text-terracotta-700 bg-sand-200 px-3 py-2 border-l-4 border-terracotta-500">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper-sm text-[16px] font-semibold hover:bg-terracotta-700 cursor-pointer"
          >
            {submitting
              ? 'Joining...'
              : details.hasExistingAccount
                ? 'Log in to join'
                : 'Set password and join'}
          </button>
        </form>
      </div>
    </div>
  );
}
