import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, ShieldAlert, Smartphone } from 'lucide-react';
import type { PlatformSettings, UserProfile, WalletTransaction, WithdrawalMethod } from '../types/pesawave';
import {
  calculateWithdrawalFee,
  formatKES,
  normalizeKenyanPhone,
  validatePaymentAmount,
} from '../utils/fintech';

interface WithdrawalFormProps {
  authToken: string;
  user: UserProfile;
  platformSettings?: PlatformSettings;
  onSuccess: (updatedUser: UserProfile, transaction: WalletTransaction) => void;
}

type WithdrawalStep = 'form' | 'confirm' | 'tracking';

export function WithdrawalForm({
  authToken,
  user,
  platformSettings,
  onSuccess,
}: WithdrawalFormProps) {
  const [step, setStep] = useState<WithdrawalStep>('form');
  const [method, setMethod] = useState<WithdrawalMethod>('mpesa');
  const [phone, setPhone] = useState(user.phone || '');
  const [accountDetail, setAccountDetail] = useState('');
  const [amount, setAmount] = useState('500');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdTx, setCreatedTx] = useState<WalletTransaction | null>(null);

  const numericAmount = Math.max(0, Math.round(Number(amount) || 0));
  const mpesaBreakdown = calculateWithdrawalFee(numericAmount);
  const fee =
    method === 'bank_transfer'
      ? (platformSettings?.bankTransferFeeKes ?? 45)
      : method === 'airtel_money'
        ? (platformSettings?.airtelFeeKes ?? 15)
        : mpesaBreakdown.fee;
  const totalDeducted = numericAmount + fee;
  const minWithdraw = platformSettings?.minWithdrawalKes ?? 50;
  const phoneRes = normalizeKenyanPhone(phone);

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (method === 'bank_transfer') {
      if (accountDetail.trim().length < 6) {
        setError('Enter your bank name and account number.');
        return;
      }
    } else if (!phoneRes.valid) {
      setError(phoneRes.error || 'Enter a valid mobile money number.');
      return;
    }

    const amtCheck = validatePaymentAmount(amount, minWithdraw, 70000);
    if (!amtCheck.valid) {
      setError(amtCheck.error || 'Enter a valid withdrawal amount.');
      return;
    }

    if (totalDeducted > user.balance) {
      setError(
        `Insufficient available balance. Required total (incl. ${formatKES(fee)} fee) is ${formatKES(totalDeducted)}.`
      );
      return;
    }

    setStep('confirm');
  };

  const handleConfirmWithdrawal = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/wallet/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          method,
          phone: method === 'bank_transfer' ? user.phone : phoneRes.normalized,
          accountDetail: method === 'bank_transfer' ? accountDetail.trim() : undefined,
          amount: numericAmount,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        transaction?: WalletTransaction;
        updatedUser?: UserProfile;
        error?: string;
      };
      if (!res.ok || !body.transaction || !body.updatedUser) {
        setError(body.error || 'Withdrawal failed. Please try again.');
        return;
      }

      setCreatedTx(body.transaction);
      setStep('tracking');
      onSuccess(body.updatedUser, body.transaction);
    } catch {
      setError('Network error while submitting withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep('form');
    setCreatedTx(null);
    setError(null);
  };

  const methodLabel =
    method === 'bank_transfer'
      ? 'Bank Transfer'
      : method === 'airtel_money'
        ? 'Airtel Money'
        : 'M-PESA';

  return (
    <div className="pw-glass rounded-2xl p-6 sm:p-7 text-slate-100">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-white">
            Withdraw Funds
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Transparent fees · Status stays Processing until provider/admin confirmation
          </p>
        </div>
        <div className="text-right">
          <span className="block text-[11px] text-slate-400">Available Balance</span>
          <span className="font-mono text-base font-semibold text-[#F0C954] tabular-nums">
            {formatKES(user.balance, true)}
          </span>
        </div>
      </div>

      {step === 'form' && (
        <form onSubmit={handleReview} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#050B18] p-1 border border-white/10 text-xs">
            {(
              [
                { id: 'mpesa', label: 'M-Pesa' },
                { id: 'airtel_money', label: 'Airtel Money' },
                { id: 'bank_transfer', label: 'Bank Transfer' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMethod(opt.id);
                  setError(null);
                }}
                className={`rounded-md py-2 font-medium transition-colors ${
                  method === opt.id ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {method === 'bank_transfer' ? (
            <div>
              <label htmlFor="wdr-bank" className="block text-xs font-medium text-slate-300">
                Bank Name &amp; Account Number
              </label>
              <input
                id="wdr-bank"
                type="text"
                value={accountDetail}
                onChange={(e) => setAccountDetail(e.target.value)}
                placeholder="e.g. Equity Bank — 01234567890"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="wdr-phone" className="block text-xs font-medium text-slate-300">
                Registered {methodLabel} Phone Number
              </label>
              <div className="relative mt-1.5">
                <Smartphone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="wdr-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="0712345678"
                  className="w-full rounded-lg border border-slate-700 bg-[#050B18] py-2.5 pl-10 pr-3 font-mono text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="wdr-amount" className="block text-xs font-medium text-slate-300">
              Withdrawal Amount (KES)
            </label>
            <input
              id="wdr-amount"
              type="number"
              min={minWithdraw}
              max={70000}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError(null);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 font-mono text-sm text-white focus:border-[#38BDF8] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[100, 500, 1000, 2500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                    numericAmount === preset
                      ? 'border-[#38BDF8] bg-[#2563EB]/25 text-white'
                      : 'border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {formatKES(preset)}
                </button>
              ))}
            </div>
          </div>

          <dl className="space-y-2 rounded-xl border border-white/10 bg-[#050B18]/70 p-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Amount to receive</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">
                {formatKES(numericAmount)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Transaction fee ({methodLabel})</dt>
              <dd className="font-mono font-medium text-slate-200 tabular-nums">
                {formatKES(fee)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-2 text-sm">
              <dt className="font-semibold text-white">Total deducted</dt>
              <dd className="font-mono font-bold text-[#F0C954] tabular-nums">
                {formatKES(totalDeducted)}
              </dd>
            </div>
          </dl>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Review Withdrawal
          </button>
        </form>
      )}

      {step === 'confirm' && (
        <div className="mt-5 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-[#F0C954]/30 bg-[#F0C954]/10 p-3.5 text-xs text-amber-100">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#F0C954]" aria-hidden="true" />
            <span>
              Confirming submits your request as <strong>Processing</strong>. It will only become <strong>Successful</strong> after authorized settlement verification.
            </span>
          </div>

          <dl className="divide-y divide-white/10 rounded-xl border border-white/10 px-4 text-sm">
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Method</dt>
              <dd className="font-medium text-white">{methodLabel}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Destination</dt>
              <dd className="font-mono font-medium text-white">
                {method === 'bank_transfer' ? accountDetail : phoneRes.display}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Payout amount</dt>
              <dd className="font-mono font-medium text-white tabular-nums">
                {formatKES(numericAmount)}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Fee</dt>
              <dd className="font-mono font-medium text-white tabular-nums">{formatKES(fee)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="font-semibold text-white">Total deducted</dt>
              <dd className="font-mono font-bold text-[#F0C954] tabular-nums">
                {formatKES(totalDeducted)}
              </dd>
            </div>
          </dl>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('form')}
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmWithdrawal()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#F0C954] px-5 py-2.5 text-sm font-bold text-[#050B18] hover:bg-[#e5be48] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Confirm Withdrawal
            </button>
          </div>
        </div>
      )}

      {step === 'tracking' && createdTx && (
        <div className="mt-5 space-y-5">
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="font-display text-base font-bold text-white">
                Withdrawal Queued — Processing
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-slate-300">
              Reference: {createdTx.reference}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Status remains <strong className="text-[#F0C954]">Processing</strong> until confirmed by our payment team or provider.
            </p>
          </div>

          <button
            type="button"
            onClick={reset}
            className="w-full rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/5"
          >
            Start Another Withdrawal
          </button>
        </div>
      )}
    </div>
  );
}
