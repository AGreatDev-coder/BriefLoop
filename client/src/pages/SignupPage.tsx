import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { UserRole } from '../api/types';
import { useAppStore } from '../store/useAppStore';

export default function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshSession } = useAppStore();

  const initialRole: UserRole = searchParams.get('as') === 'client' ? 'client' : 'builder';
  const [role, setRole] = useState<UserRole>(initialRole);
  const [enableBothRoles, setEnableBothRoles] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const roles: UserRole[] = enableBothRoles ? ['builder', 'client'] : [role];
      const session = await authApi.signUp({
        name,
        email,
        password,
        role,
        roles,
        keepLoggedIn: true,
      });
      refreshSession();
      navigate(session.role === 'client' ? '/client' : '/app', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 py-10 px-4 flex items-center justify-center"
    >
      <div className="w-full max-w-md bg-sand-50 border border-sand-400 shadow-paper p-6 sm:p-8 space-y-6">
        <div>
          <Link to="/login" className="text-[14px] text-cobalt-600 underline">
            &larr; Back to Log in
          </Link>
          <h1 className="mt-3 font-display text-3xl font-bold text-cobalt-800">
            Create {role === 'client' ? 'client' : 'builder'} account
          </h1>
          <p className="mt-1 text-[15px] text-cobalt-800">
            {role === 'client'
              ? 'Discover builders, compare portfolios, and send structured project requests.'
              : 'Manage briefs, daily proofs, milestones, and Build Rating in one workspace.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Account role">
          <button
            type="button"
            onClick={() => setRole('builder')}
            className={`min-h-[42px] px-3 border-2 text-[14px] font-semibold cursor-pointer ${
              role === 'builder'
                ? 'bg-cobalt-600 text-sand-50 border-cobalt-950'
                : 'bg-sand-100 text-cobalt-800 border-sand-400'
            }`}
          >
            Builder
          </button>
          <button
            type="button"
            onClick={() => setRole('client')}
            className={`min-h-[42px] px-3 border-2 text-[14px] font-semibold cursor-pointer ${
              role === 'client'
                ? 'bg-cobalt-600 text-sand-50 border-cobalt-950'
                : 'bg-sand-100 text-cobalt-800 border-sand-400'
            }`}
          >
            Client
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="su-name" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
              Your name
            </label>
            <input
              id="su-name"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Ronak Samal"
              className="w-full min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px] text-cobalt-800"
            />
          </div>

          <div>
            <label htmlFor="su-email" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
              Email
            </label>
            <input
              id="su-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              className="w-full min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px] text-cobalt-800"
            />
          </div>

          <div>
            <label htmlFor="su-pass" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
              Password
            </label>
            <div className="flex gap-2">
              <input
                id="su-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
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

          <label className="flex items-center gap-2 text-[13px] text-cobalt-800 cursor-pointer">
            <input
              type="checkbox"
              checked={enableBothRoles}
              onChange={(e) => setEnableBothRoles(e.target.checked)}
              className="w-4 h-4 accent-cobalt-600"
            />
            <span>Also enable switching between Builder and Client roles on this account</span>
          </label>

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
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
