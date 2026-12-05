import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';

export default function ForgotPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [canSetPassword, setCanSetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email.');
      return;
    }
    const res = await authApi.resetPasswordDemo({ email });
    setCanSetPassword(res.canSetPassword);
    setStep('reset');
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await authApi.resetPasswordDemo({ email, newPassword });
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    }
  };

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 py-10 px-4 flex items-center justify-center"
    >
      <div className="w-full max-w-md bg-sand-50 border border-sand-400 shadow-paper p-6 sm:p-8 space-y-5">
        <div>
          <Link to="/login" className="text-[14px] text-cobalt-600 underline">
            &larr; Back to Log in
          </Link>
          <h1 className="mt-3 font-display text-3xl font-bold text-cobalt-800">
            Reset builder password
          </h1>
          <p className="mt-1 text-[13px] text-terracotta-700">
            Demo mode: no email is sent.
          </p>
        </div>

        {step === 'email' ? (
          <form onSubmit={handleCheckEmail} className="space-y-4" noValidate>
            <div>
              <label htmlFor="fg-email" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
                Builder email
              </label>
              <input
                id="fg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px] text-cobalt-800"
              />
            </div>

            {error && <p className="text-[14px] text-terracotta-700">{error}</p>}

            <button
              type="submit"
              className="w-full min-h-[44px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[15px] font-semibold cursor-pointer"
            >
              Continue
            </button>
          </form>
        ) : done ? (
          <div className="space-y-4">
            <p className="text-[16px] text-cobalt-800">Password updated. You can now log in.</p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full min-h-[44px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[15px] font-semibold cursor-pointer"
            >
              Go to Log in
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-[15px] text-cobalt-800">
              If that email has an account, you can now set a new password.
            </p>
            {canSetPassword && (
              <form onSubmit={handleSetPassword} className="space-y-4">
                <div>
                  <label htmlFor="fg-newpass" className="block text-[14px] font-semibold text-cobalt-800 mb-1.5">
                    Choose a new password
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="fg-newpass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="flex-1 min-h-[44px] border-2 border-cobalt-800 bg-sand-100 px-3.5 text-[16px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="min-h-[44px] px-4 border-2 border-cobalt-800 text-[14px] cursor-pointer"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                {error && <p className="text-[14px] text-terracotta-700">{error}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[15px] font-semibold cursor-pointer"
                >
                  Save new password
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
