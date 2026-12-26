import { useState } from 'react';
import { Loader2, Shield, X } from 'lucide-react';
import type { PlatformSettings, UserProfile } from '../types/pesawave';
import { AFRICAN_COUNTRIES, KENYAN_COUNTIES } from '../data/demoData';
import { BrandLogo } from './BrandLogo';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  platformSettings?: PlatformSettings;
  onClose: () => void;
  onSuccess: (token: string, user: UserProfile) => void;
  onOpenAdmin: () => void;
}

export function AuthModal({
  initialMode,
  platformSettings,
  onClose,
  onSuccess,
  onOpenAdmin,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [county, setCounty] = useState('Nairobi');
  const [referralCode, setReferralCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [publicFeedConsent, setPublicFeedConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fillDemoAccount = () => {
    setMode('login');
    setEmail('amina@pesawave.co.ke');
    setPassword('DemoWave2026!');
    setError(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        if (!res.ok) {
          setError(body.error || 'Could not process password recovery request.');
          return;
        }
        setInfoMsg(body.message || 'Recovery instructions queued.');
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : {
              fullName,
              email,
              phone,
              county,
              country,
              referralCode: referralCode.trim() || undefined,
              password,
              confirmPassword,
              publicFeedConsent,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };

      if (!res.ok || !body.token || !body.user) {
        setError(body.error || 'Authentication failed. Please check your details.');
        return;
      }

      onSuccess(body.token, body.user);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030711]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="pw-view-enter relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700/70 bg-[#0A1428] p-6 sm:p-7 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <BrandLogo tone="light" />

        <h2
          id="auth-modal-title"
          className="mt-4 font-display text-2xl font-bold tracking-tight text-white"
        >
          {mode === 'login'
            ? 'Sign in to PESAWAVE'
            : mode === 'register'
              ? 'Open your account'
              : 'Password recovery'}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {mode === 'login'
            ? 'Access funded tasks, your digital wallet, referrals, and withdrawals.'
            : mode === 'register'
              ? 'Access verified tasks, earnings tracking, referrals, and withdrawals.'
              : 'Enter your registered email address to request a recovery link.'}
        </p>

        {mode !== 'forgot' && (
          <div className="mt-5 grid grid-cols-2 rounded-lg bg-[#050B18] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Open Account
            </button>
          </div>
        )}

        {mode === 'register' && platformSettings?.activationFeeEnabled && (
          <div className="mt-4 rounded-xl border border-[#F0C954]/30 bg-[#F0C954]/10 p-3 text-xs text-amber-100 leading-relaxed">
            <strong className="text-[#F0C954]">
              Transparent Activation Fee: KSh {platformSettings.activationFeeKes}
            </strong>
            <br />
            Covers identity and mobile-money verification setup. Paying does not guarantee task availability or earnings. No hidden fees apply when withdrawing legitimate earnings.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Amina Wanjiku"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.co.ke"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300">
                    Phone Number
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    placeholder="0712345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-sm text-white placeholder:font-sans placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="auth-country" className="block text-xs font-medium text-slate-300">
                    Country
                  </label>
                  <select
                    id="auth-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  >
                    {AFRICAN_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-county" className="block text-xs font-medium text-slate-300">
                    Region / County
                  </label>
                  <select
                    id="auth-county"
                    value={county}
                    onChange={(e) => setCounty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  >
                    {KENYAN_COUNTIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="auth-ref" className="block text-xs font-medium text-slate-300">
                    Referral Code <span className="font-normal text-slate-500">(optional)</span>
                  </label>
                  <input
                    id="auth-ref"
                    type="text"
                    placeholder="e.g. AMINA254"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-sm text-white placeholder:font-sans placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {mode !== 'forgot' && (
            <div className={`grid grid-cols-1 gap-3 ${mode === 'register' ? 'sm:grid-cols-2' : ''}`}>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'register' ? 'Min 8 chars' : 'Enter password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-confirm" className="block text-xs font-medium text-slate-300">
                    Confirm Password
                  </label>
                  <input
                    id="auth-confirm"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 text-[11px] text-slate-400 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={publicFeedConsent}
                onChange={(e) => setPublicFeedConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-600 bg-[#050B18]"
              />
              <span>
                Allow my first name initial and masked phone number to appear in the optional public payout feed.
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}
          {infoMsg && (
            <p role="status" className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-200">
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F0C954] px-4 py-2.5 text-sm font-bold text-[#050B18] transition-colors hover:bg-[#e5be48] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'register'
                ? 'Open Your Account'
                : 'Request Recovery Link'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setError(null);
              }}
              className="text-slate-400 hover:text-white"
            >
              Forgot password?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMsg(null);
              }}
              className="text-slate-400 hover:text-white"
            >
              Back to login
            </button>
          )}

          <button
            type="button"
            onClick={fillDemoAccount}
            className="font-medium text-[#38BDF8] hover:underline"
          >
            Quick login (Amina)
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-1 font-medium text-slate-400 hover:text-[#F0C954]"
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Admin
          </button>
        </div>
      </div>
    </div>
  );
}
