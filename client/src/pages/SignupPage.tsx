import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { useAppStore } from '../store/useAppStore';

export default function SignupPage() {
  const navigate = useNavigate();
  const { refreshSession } = useAppStore();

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
      await authApi.signUpBuilder({ name, email, password, keepLoggedIn: true });
      refreshSession();
      navigate('/app', { replace: true });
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
            Create builder account
          </h1>
          <p className="mt-1 text-[15px] text-cobalt-800">
            Clients do not sign up here — invite them from inside a project.
          </p>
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
