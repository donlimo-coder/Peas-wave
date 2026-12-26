import { useState } from 'react';
import { Check, CheckCircle2, Copy, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import {
  DEFAULT_POCHI_NUMBER,
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  formatKES,
  normalizeKenyanPhone,
} from '../utils/fintech';
import { WhatsAppLogo } from './WhatsAppSupportButton';

interface PochiPaymentCardProps {
  authToken?: string | null;
  pochiNumber?: string;
  whatsappNumber?: string;
  defaultAmount?: number;
  allowCustomAmount?: boolean;
  defaultPhone?: string;
  defaultName?: string;
  compact?: boolean;
  onRecorded?: (reference: string) => void;
}

export function PochiPaymentCard({
  authToken,
  pochiNumber = DEFAULT_POCHI_NUMBER,
  whatsappNumber = DEFAULT_WHATSAPP_NUMBER,
  defaultAmount = 250,
  allowCustomAmount = true,
  defaultPhone = '',
  defaultName = '',
  compact = false,
  onRecorded,
}: PochiPaymentCardProps) {
  const [amount, setAmount] = useState(String(defaultAmount));
  const [phone, setPhone] = useState(defaultPhone);
  const [payerName, setPayerName] = useState(defaultName);
  const [mpesaCode, setMpesaCode] = useState('');
  const [copiedPochi, setCopiedPochi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recordedRef, setRecordedRef] = useState<string | null>(null);

  const numericAmount = allowCustomAmount
    ? Math.max(0, Math.round(Number(amount) || 0))
    : defaultAmount;

  const activePochi = pochiNumber || DEFAULT_POCHI_NUMBER;
  const activeWa = whatsappNumber || DEFAULT_WHATSAPP_NUMBER;

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(activePochi);
      setCopiedPochi(true);
      window.setTimeout(() => setCopiedPochi(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const phoneRes = normalizeKenyanPhone(phone);
    if (!phoneRes.valid) {
      setError(phoneRes.error || 'Enter the M-Pesa phone number you paid from.');
      return;
    }
    if (numericAmount < 50 || numericAmount > 150000) {
      setError('Enter an amount between KSh 50 and KSh 150,000.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch('/api/wallet/pochi-deposit', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          phone: phoneRes.normalized,
          payerName: payerName.trim() || undefined,
          amount: numericAmount,
          mpesaCode: mpesaCode.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reference?: string;
        error?: string;
      };
      if (!res.ok || !data.reference) {
        setError(data.error || 'Could not record payment notice.');
        return;
      }
      setRecordedRef(data.reference);
      onRecorded?.(data.reference);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const waText = [
    'Hello PESAWAVE Support, I have submitted a payment.',
    payerName.trim() ? `Name: ${payerName.trim()}` : null,
    phone.trim() ? `Phone: ${phone.trim()}` : null,
    `Number: ${activePochi}`,
    `Amount Paid: ${formatKES(numericAmount)}`,
    recordedRef ? `Reference: ${recordedRef}` : null,
    mpesaCode.trim() ? `M-Pesa Code / Message: ${mpesaCode.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const waHref = buildWhatsAppUrl(activeWa, waText) ?? '#';

  return (
    <div className={`pw-glass rounded-2xl text-slate-100 ${compact ? 'p-5' : 'p-6 sm:p-7'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight text-white">
            Payment Details
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Official M-Pesa payment · Verified via WhatsApp Support
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25D366]">
          <WhatsAppLogo className="h-4 w-4" />
          {activeWa}
        </span>
      </div>

      {/* Prominent Payment Number Box */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F0C954]/40 bg-[#F0C954]/10 p-4">
        <div>
          <p className="text-[11px] font-medium text-[#F0C954]">Business Number</p>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-white tabular-nums">
            {activePochi}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyNumber()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0C954] px-3.5 py-2 text-xs font-bold text-[#050B18] transition-colors hover:bg-[#e5be48]"
        >
          {copiedPochi ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Number
            </>
          )}
        </button>
      </div>

      <ol className="mt-4 space-y-1.5 text-xs leading-relaxed text-slate-300 list-decimal pl-4">
        <li>
          Go to <strong className="text-white">M-Pesa → Lipa na M-Pesa</strong>.
        </li>
        <li>
          Enter number <strong className="font-mono text-[#F0C954]">{activePochi}</strong> and amount{' '}
          <strong className="font-mono text-white">{formatKES(numericAmount)}</strong>.
        </li>
        <li>
          Complete with your M-Pesa PIN, then contact WhatsApp{' '}
          <strong className="font-mono text-[#25D366]">{activeWa}</strong>.
        </li>
      </ol>

      {recordedRef ? (
        <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-white">Payment notice recorded</p>
              <p className="mt-1 text-xs text-slate-200">
                Reference: <span className="font-mono font-semibold text-[#F0C954]">{recordedRef}</span> · Status: Pending Verification.
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Message our official WhatsApp support desk ({activeWa}) with your reference so we can verify and credit your account.
              </p>
            </div>
          </div>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-3 text-xs font-bold text-white shadow-[0_6px_18px_rgba(37,211,102,0.35)] transition-colors hover:bg-[#1EBE5D]"
          >
            <WhatsAppLogo className="h-4 w-4 shrink-0" />
            Chat on WhatsApp ({activeWa})
          </a>
          <button
            type="button"
            onClick={() => {
              setRecordedRef(null);
              setMpesaCode('');
            }}
            className="w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            Record Another Payment
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={compact ? 'pochi-phone-landing' : 'pochi-phone-dash'}
                className="block text-xs font-medium text-slate-300"
              >
                Your M-Pesa Phone Number
              </label>
              <div className="relative mt-1">
                <Smartphone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id={compact ? 'pochi-phone-landing' : 'pochi-phone-dash'}
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="0712345678"
                  className="w-full rounded-lg border border-slate-700 bg-[#050B18] py-2.5 pl-9 pr-3 font-mono text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>
            {allowCustomAmount && (
              <div>
                <label
                  htmlFor={compact ? 'pochi-amt-landing' : 'pochi-amt-dash'}
                  className="block text-xs font-medium text-slate-300"
                >
                  Amount Paid (KES)
                </label>
                <input
                  id={compact ? 'pochi-amt-landing' : 'pochi-amt-dash'}
                  type="number"
                  min={50}
                  max={150000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 font-mono text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            )}
          </div>

          {!defaultName && (
            <div>
              <label
                htmlFor={compact ? 'pochi-name-landing' : 'pochi-name-dash'}
                className="block text-xs font-medium text-slate-300"
              >
                Your Full Name <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <input
                id={compact ? 'pochi-name-landing' : 'pochi-name-dash'}
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder="Name on your PESAWAVE account"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor={compact ? 'pochi-code-landing' : 'pochi-code-dash'}
              className="block text-xs font-medium text-slate-300"
            >
              M-Pesa Code or SMS <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id={compact ? 'pochi-code-landing' : 'pochi-code-dash'}
              rows={2}
              value={mpesaCode}
              onChange={(e) => setMpesaCode(e.target.value)}
              placeholder="Paste your M-Pesa code (e.g. SLK82J9K1X) or SMS..."
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          {allowCustomAmount && (
            <div className="flex flex-wrap gap-1.5">
              {[250, 1500, 3500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                    numericAmount === preset
                      ? 'border-[#F0C954] bg-[#F0C954]/20 text-white'
                      : 'border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {preset === 250 ? 'Basic · KSh 250' : preset === 1500 ? 'Pro · KSh 1,500' : 'Elite · KSh 3,500'}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F0C954] px-4 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Submit Payment Notice
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D]"
            >
              <WhatsAppLogo className="h-4 w-4 shrink-0" />
              WhatsApp {activeWa}
            </a>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <span>
              Payments stay pending until verified by our support desk.
            </span>
          </p>
        </form>
      )}
    </div>
  );
}
