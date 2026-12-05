import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isHttpApiMode } from '../api';
import {
  authApi,
  DEMO_BUILDER_EMAIL,
  DEMO_CLIENT_EMAIL,
  DEMO_PASSWORD,
  RateLimitError,
} from '../api/auth';
import { UserRole } from '../api/types';
import { useAppStore } from '../store/useAppStore';

const LAST_ROLE_KEY = 'briefloop_last_role';
const IS_DEMO_MODE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DEMO_MODE !== 'false';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshSession } = useAppStore();

  const [role, setRole] = useState<UserRole>(() => {
    const paramRole = searchParams.get('as');
    if (paramRole === 'client' || paramRole === 'builder') return paramRole;
    try {
      const saved = localStorage.getItem(LAST_ROLE_KEY);
      if (saved === 'client' || saved === 'builder') return saved;
    } catch {
      // ignore
    }
    return 'builder';
  });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Handle ?as=client&project=<id>&demo=1 from "Try as client"
  useEffect(() => {
    const isDemoSwitch = searchParams.get('demo') === '1';
    const asRole = searchParams.get('as');
    const projectId = searchParams.get('project') || undefined;
    if (IS_DEMO_MODE && isDemoSwitch && (asRole === 'client' || asRole === 'builder')) {
      authApi.loginAsDemo(asRole, projectId).then(() => {
        refreshSession();
        if (asRole === 'client' && projectId) {
          navigate(`/client/p/${projectId}`, { replace: true });
        } else {
          navigate(asRole === 'builder' ? '/app' : '/client', { replace: true });
        }
      });
    }
  }, [searchParams, navigate, refreshSession]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const selectRole = (next: UserRole) => {
    setRole(next);
    setError(null);
    try {
      localStorage.setItem(LAST_ROLE_KEY, next);
    } catch {
      // ignore
    }
  };

  const redirectAfterLogin = (loggedRole: UserRole) => {
    const next = searchParams.get('next');
    if (next) {
      const allowed =
        (loggedRole === 'builder' && next.startsWith('/app')) ||
        (loggedRole === 'client' && next.startsWith('/client'));
      if (allowed) {
        navigate(next, { replace: true });
        return;
      }
    }
    navigate(loggedRole === 'builder' ? '/app' : '/client', { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (!isHttpApiMode) {
        await authApi.ensureDemoSeed();
      }
      const session = await authApi.signIn({ email, password, role, keepLoggedIn });
      refreshSession();
      redirectAfterLogin(session.role);
    } catch (err: unknown) {
      if (err instanceof RateLimitError) {
        setCooldown(err.retryAfterSeconds);
      }
      setError(err instanceof Error ? err.message : 'Wrong email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setError(null);
    const session = await authApi.loginAsDemo(demoRole);
    refreshSession();
    redirectAfterLogin(session.role);
  };

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 py-10 px-4 sm:px-8 flex items-center justify-center"
    >
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Left: flat paper illustration */}
        <div className="md:col-span-5 space-y-5">
          <Link to="/" className="inline-block text-[14px] font-medium text-cobalt-600 hover:underline">
            &larr; Back to BriefLoop
          </Link>

          <div className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-4">
            <div className="bg-sand-200 border border-dashed border-sand-400 p-3 text-[14px] italic text-cobalt-800">
              &ldquo;Bhai website chahiye, modern look, next month tak...&rdquo;
            </div>
            <div className="text-center font-mono text-[13px] text-terracotta-700">&darr;</div>
            <div className="bg-sand-100 border-2 border-cobalt-600 p-3 space-y-1.5">
              <span className="inline-block bg-terracotta-600 text-sand-50 font-mono text-[13px] px-2 py-0.5">
                BRIEF READY
              </span>
              <p className="text-[14px] font-semibold text-cobalt-800">
                Confirmed scope, clear steps, daily proof.
              </p>
            </div>
          </div>

          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-black text-cobalt-800">
              Vague in. <span className="italic font-normal text-terracotta-500">Clear out.</span>
            </h1>
            <p className="mt-2 text-[16px] text-cobalt-800">
              One workspace where builders and clients stay on the same page from message to launch.
            </p>
          </div>
        </div>

        {/* Right: Login Paper Card */}
        <div className="md:col-span-7 bg-sand-50 border border-sand-400 shadow-paper p-6 sm:p-8 space-y-6">
          {/* Role choice tiles */}
          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Choose your role">
            <button
              type="button"
              onClick={() => selectRole('builder')}
              aria-pressed={role === 'builder'}
              className={`min-h-[48px] px-4 py-3 border-2 text-[15px] font-semibold cursor-pointer ${
                role === 'builder'
                  ? 'bg-cobalt-600 text-sand-50 border-cobalt-950'
                  : 'bg-sand-100 text-cobalt-800 border-sand-400 hover:border-cobalt-600'
              }`}
            >
              Continue as Builder
            </button>
            <button
              type="button"
              onClick={() => selectRole('client')}
              aria-pressed={role === 'client'}
              className={`min-h-[48px] px-4 py-3 border-2 text-[15px] font-semibold cursor-pointer ${
                role === 'client'
                  ? 'bg-cobalt-600 text-sand-50 border-cobalt-950'
                  : 'bg-sand-100 text-cobalt-800 border-sand-400 hover:border-cobalt-600'
              }`}
            >
              Continue as Client
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@example.com"
                className={`w-full min-h-[44px] border-2 bg-sand-100 px-3.5 text-[16px] text-cobalt-800 ${
                  error ? 'border-terracotta-500' : 'border-cobalt-800'
                }`}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
                Password
              </label>
              <div className="flex gap-2">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="At least 8 characters"
                  className={`flex-1 min-h-[44px] border-2 bg-sand-100 px-3.5 text-[16px] text-cobalt-800 ${
                    error ? 'border-terracotta-500' : 'border-cobalt-800'
                  }`}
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

            <label className="flex items-center gap-2.5 text-[14px] text-cobalt-800 cursor-pointer">
              <input
                type="checkbox"
                checked={keepLoggedIn}
                onChange={(e) => setKeepLoggedIn(e.target.checked)}
                className="w-4 h-4 accent-cobalt-600"
              />
              <span>Keep me logged in on this device</span>
            </label>

            {error && (
              <p role="alert" className="text-[14px] font-medium text-terracotta-700 bg-sand-200 px-3 py-2 border-l-4 border-terracotta-500">
                {error}
                {cooldown > 0 ? ` (${cooldown}s)` : ''}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || cooldown > 0}
              className="w-full min-h-[46px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper-sm text-[16px] font-semibold hover:bg-terracotta-700 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          {/* Role-specific links under button */}
          {role === 'builder' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-cobalt-800 pt-1">
              <span>
                New here?{' '}
                <Link to="/signup" className="font-semibold text-cobalt-600 underline">
                  Create an account
                </Link>
              </span>
              <Link to="/forgot" className="text-cobalt-600 underline">
                Forgot password?
              </Link>
            </div>
          ) : (
            <div className="text-[14px] text-cobalt-800 space-y-1.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  New client?{' '}
                  <Link to="/signup?as=client" className="font-semibold text-cobalt-600 underline">
                    Create a client account
                  </Link>
                </span>
              </div>
              <p className="text-cobalt-800/80">
                Have a project invite link? Open it to set your password and join directly.
              </p>
            </div>
          )}

          {/* Demo block */}
          {IS_DEMO_MODE && (
            <div className="pt-5 border-t border-sand-400 space-y-3">
              <p className="text-[14px] font-semibold text-cobalt-800">Just looking?</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoLogin('builder')}
                  className="min-h-[44px] px-3 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                >
                  Continue as demo builder
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin('client')}
                  className="min-h-[44px] px-3 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                >
                  Continue as demo client
                </button>
              </div>
              <div className="text-[13px] text-cobalt-800/85 bg-sand-100 p-3 border border-sand-400 space-y-0.5">
                <p>Demo builder: {DEMO_BUILDER_EMAIL} / {DEMO_PASSWORD}</p>
                <p>Demo client: {DEMO_CLIENT_EMAIL} / {DEMO_PASSWORD}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
