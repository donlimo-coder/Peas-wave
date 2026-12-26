import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Crown, Loader2, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import type {
  PaidPlanTier,
  PlatformSettings,
  UserProfile,
  WalletTransaction,
} from '../types/pesawave';
import {
  PLAN_RANK,
  calculateUpgradeCostKes,
  getDefaultPlans,
  getPlanLabel,
} from '../utils/plans';
import {
  DEFAULT_POCHI_NUMBER,
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  formatKES,
} from '../utils/fintech';
import { WhatsAppLogo } from './WhatsAppSupportButton';

interface PlansPanelProps {
  authToken: string;
  user: UserProfile;
  platformSettings?: PlatformSettings;
  paystackMode: 'live' | 'test' | 'sandbox_demo';
  initialSelectedPlan?: PaidPlanTier | null;
  onActivated: (updatedUser: UserProfile, transaction?: WalletTransaction) => void;
  onNotify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

interface PendingPochiReceipt {
  reference: string;
  planId: PaidPlanTier;
  amount: number;
  phone: string;
  mpesaCode: string;
  pochiNumber: string;
  whatsappNumber: string;
}

export function PlansPanel({
  authToken,
  user,
  platformSettings,
  initialSelectedPlan = null,
  onActivated,
  onNotify,
}: PlansPanelProps) {
  const plans = getDefaultPlans(platformSettings);
  const currentRank = PLAN_RANK[user.planTier ?? 'free'] ?? 0;
  const pochiNumber = platformSettings?.pochiLaBiasharaNumber || DEFAULT_POCHI_NUMBER;
  const whatsappNumber = platformSettings?.whatsappNumber || DEFAULT_WHATSAPP_NUMBER;

  const [selectedPlan, setSelectedPlan] = useState<PaidPlanTier | null>(initialSelectedPlan);
  const [paymentMethod, setPaymentMethod] = useState<'pochi_la_biashara' | 'wallet'>('pochi_la_biashara');

  useEffect(() => {
    if (initialSelectedPlan) {
      setSelectedPlan(initialSelectedPlan);
    }
  }, [initialSelectedPlan]);
  const [mpesaPhone, setMpesaPhone] = useState(user.phone || '');
  const [mpesaCode, setMpesaCode] = useState('');
  const [copiedPochi, setCopiedPochi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingPochi, setPendingPochi] = useState<PendingPochiReceipt | null>(null);

  const activeTarget = selectedPlan ? plans.find((p) => p.id === selectedPlan) ?? null : null;
  const activeCost = selectedPlan
    ? calculateUpgradeCostKes(user.planTier, selectedPlan, plans)
    : 0;

  const handleCopyPochi = async () => {
    try {
      await navigator.clipboard.writeText(pochiNumber);
      setCopiedPochi(true);
      window.setTimeout(() => setCopiedPochi(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/plans/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          planId: selectedPlan,
          paymentMethod,
          phone: paymentMethod === 'wallet' ? undefined : mpesaPhone,
          mpesaCode: paymentMethod === 'pochi_la_biashara' ? mpesaCode.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mode?: string;
        status?: string;
        reference?: string;
        displayText?: string;
        amount?: number;
        phone?: string;
        pochiNumber?: string;
        whatsappNumber?: string;
        updatedUser?: UserProfile;
        transaction?: WalletTransaction;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not process plan activation request.');
        return;
      }

      if (data.mode === 'pochi_la_biashara' && data.reference) {
        setPendingPochi({
          reference: data.reference,
          planId: selectedPlan,
          amount: data.amount ?? activeCost,
          phone: mpesaPhone,
          mpesaCode: mpesaCode.trim(),
          pochiNumber: data.pochiNumber || pochiNumber,
          whatsappNumber: data.whatsappNumber || whatsappNumber,
        });
        if (data.transaction) {
          onActivated(user, data.transaction);
        }
        onNotify('Payment request recorded. Contact WhatsApp support to activate your plan.', 'info');
        return;
      }

      if (data.mode === 'wallet' && data.updatedUser) {
        onActivated(data.updatedUser, data.transaction);
        setSelectedPlan(null);
        onNotify(`${getPlanLabel(selectedPlan)} plan activated! Higher-paying tasks are now unlocked.`, 'success');
        return;
      }
    } catch {
      setError('Network error while contacting server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const pochiWaUrl = pendingPochi
    ? buildWhatsAppUrl(
        pendingPochi.whatsappNumber,
        [
          `Hello PESAWAVE Support, I have submitted payment for the ${getPlanLabel(pendingPochi.planId)} Plan.`,
          `Member: ${user.fullName} (${user.email})`,
          `Phone: ${pendingPochi.phone}`,
          `Number: ${pendingPochi.pochiNumber}`,
          `Amount Paid: ${formatKES(pendingPochi.amount)}`,
          `Reference: ${pendingPochi.reference}`,
          pendingPochi.mpesaCode ? `M-Pesa Code / Message: ${pendingPochi.mpesaCode}` : null,
        ]
          .filter(Boolean)
          .join('\n')
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Current Plan Banner */}
      <div className="pw-glass rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border-[#F0C954]/25">
        <div>
          <p className="text-xs font-medium text-[#38BDF8]">Current Membership Access</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Crown className="h-5 w-5 text-[#F0C954]" aria-hidden="true" />
            {getPlanLabel(user.planTier)} Plan
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {user.planTier === 'free'
              ? 'Choose a plan below to unlock verified micro-tasks and higher-paying queues.'
              : user.planTier === 'elite'
                ? 'All Basic, Pro, and Elite specialist tasks are unlocked on your account.'
                : 'Upgrade anytime by paying only the price difference from your current tier.'}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[11px] text-slate-400">Available Wallet Balance</p>
          <p className="font-mono text-xl font-bold text-[#F0C954] tabular-nums">
            {formatKES(user.balance, true)}
          </p>
        </div>
      </div>

      {/* Plan Comparison Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {plans.map((plan) => {
          const planRank = PLAN_RANK[plan.id];
          const isCurrent = user.planTier === plan.id;
          const isIncluded = currentRank > planRank;
          const upgradeCost = calculateUpgradeCostKes(user.planTier, plan.id, plans);
          const hasCredit = user.planTier !== 'free' && upgradeCost > 0 && upgradeCost < plan.priceKes;

          return (
            <article
              key={plan.id}
              className={`pw-glass flex flex-col justify-between rounded-2xl p-6 transition-colors ${
                plan.id === 'pro'
                  ? 'border-[#F0C954]/50 shadow-[0_0_32px_-12px_rgba(240,201,84,0.3)]'
                  : isCurrent
                    ? 'border-[#38BDF8]/50'
                    : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-white">{plan.name}</h3>
                  {isCurrent ? (
                    <span className="text-[11px] font-semibold text-emerald-400">Active Plan</span>
                  ) : isIncluded ? (
                    <span className="text-[11px] font-medium text-slate-400">Included</span>
                  ) : plan.badge ? (
                    <span className="text-[11px] font-semibold text-[#F0C954]">{plan.badge}</span>
                  ) : null}
                </div>

                <div className="mt-4">
                  <p className="font-mono text-3xl font-bold text-white tabular-nums">
                    {formatKES(plan.priceKes)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {hasCredit
                      ? `Pay only ${formatKES(upgradeCost)} upgrade difference`
                      : 'One-time tier access unlock'}
                  </p>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">{plan.tagline}</p>

                <ul className="mt-5 space-y-2.5 border-t border-white/10 pt-4 text-xs text-slate-200">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-white/10">
                {isCurrent || isIncluded ? (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-300 cursor-default"
                  >
                    {isCurrent ? 'Your Current Plan' : 'Included in Your Plan'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(plan.id);
                      setError(null);
                      setPendingPochi(null);
                    }}
                    className={`w-full rounded-lg px-4 py-2.5 text-xs font-bold transition-colors ${
                      plan.id === 'pro'
                        ? 'bg-[#F0C954] text-[#050B18] hover:bg-[#e5be48]'
                        : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {hasCredit
                      ? `Upgrade to ${plan.name} (${formatKES(upgradeCost)})`
                      : `Activate ${plan.name} (${formatKES(upgradeCost)})`}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Checkout Drawer / Panel */}
      {activeTarget && (
        <div className="pw-glass rounded-2xl p-6 border-[#38BDF8]/40 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#38BDF8]">Confirm Plan Activation</p>
              <h3 className="mt-1 font-display text-lg font-bold text-white">
                {activeTarget.name} Plan — {formatKES(activeCost)} due now
              </h3>
              {user.planTier !== 'free' && activeCost < activeTarget.priceKes && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Includes {formatKES(activeTarget.priceKes - activeCost)} credit from your active {getPlanLabel(user.planTier)} tier.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan(null);
                setPendingPochi(null);
                setError(null);
              }}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          {pendingPochi ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-white">
                    Payment Request Submitted — Pending Verification
                  </p>
                  <p className="mt-1 text-xs text-slate-200">
                    Reference: <span className="font-mono font-semibold text-[#F0C954]">{pendingPochi.reference}</span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Tap the green WhatsApp button below with reference{' '}
                    <strong className="font-mono text-[#F0C954]">{pendingPochi.reference}</strong> for{' '}
                    <strong>{formatKES(pendingPochi.amount)}</strong> so our support desk (
                    <strong className="font-mono text-[#25D366]">{pendingPochi.whatsappNumber}</strong>) can verify and activate your plan.
                  </p>
                </div>
              </div>
              {pochiWaUrl && (
                <a
                  href={pochiWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-5 py-3 text-xs font-bold text-white shadow-[0_6px_18px_rgba(37,211,102,0.35)] hover:bg-[#1EBE5D]"
                >
                  <WhatsAppLogo className="h-4 w-4 shrink-0" />
                  Chat on WhatsApp ({pendingPochi.whatsappNumber})
                </a>
              )}
            </div>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pochi_la_biashara')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    paymentMethod === 'pochi_la_biashara'
                      ? 'border-[#25D366] bg-[#25D366]/10 text-white'
                      : 'border-slate-700 bg-[#050B18] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Smartphone className="h-5 w-5 text-[#25D366] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold">Business Number</p>
                    <p className="text-[11px] font-mono text-slate-400">{pochiNumber}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('wallet')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    paymentMethod === 'wallet'
                      ? 'border-[#F0C954] bg-[#F0C954]/10 text-white'
                      : 'border-slate-700 bg-[#050B18] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Wallet className="h-5 w-5 text-[#F0C954] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold">Wallet Balance</p>
                    <p className="text-[11px] text-slate-400">
                      {formatKES(user.balance)} available
                    </p>
                  </div>
                </button>
              </div>

              {paymentMethod === 'pochi_la_biashara' && (
                <div className="space-y-3 rounded-xl border border-[#F0C954]/35 bg-[#050B18] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-[#F0C954]">Business Number</p>
                      <p className="font-mono text-2xl font-bold tracking-wider text-white">
                        {pochiNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyPochi()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0C954] px-3 py-1.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48]"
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
                  <ol className="list-decimal space-y-1 pl-4 text-xs text-slate-300">
                    <li>Open M-Pesa → <strong>Lipa na M-Pesa</strong>.</li>
                    <li>Enter <strong className="font-mono text-[#F0C954]">{pochiNumber}</strong> and amount <strong className="font-mono text-white">{formatKES(activeCost)}</strong>.</li>
                    <li>Enter your M-Pesa code below and contact WhatsApp <strong className="font-mono text-[#25D366]">{whatsappNumber}</strong>.</li>
                  </ol>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                    <div>
                      <label htmlFor="plan-pochi-phone" className="block text-xs font-medium text-slate-300">
                        Your M-Pesa Phone Number
                      </label>
                      <input
                        id="plan-pochi-phone"
                        type="tel"
                        value={mpesaPhone}
                        onChange={(e) => setMpesaPhone(e.target.value)}
                        placeholder="0712 345 678"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0A1428] px-3 py-2 font-mono text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="plan-pochi-code" className="block text-xs font-medium text-slate-300">
                        M-Pesa Code / Message <span className="font-normal text-slate-500">(optional)</span>
                      </label>
                      <input
                        id="plan-pochi-code"
                        type="text"
                        value={mpesaCode}
                        onChange={(e) => setMpesaCode(e.target.value)}
                        placeholder="e.g. SLK82J9K1X"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0A1428] px-3 py-2 font-mono text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-red-400">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p className="flex items-center gap-1.5 text-[11px] text-slate-400 max-w-lg">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#F0C954]" aria-hidden="true" />
                  Paying for a membership tier unlocks eligible task queues and does not guarantee task approval or fixed earnings.
                </p>
                <button
                  type="submit"
                  disabled={submitting || (paymentMethod === 'wallet' && user.balance < activeCost)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  {paymentMethod === 'pochi_la_biashara'
                    ? 'Submit & Continue to WhatsApp'
                    : `Confirm & Pay ${formatKES(activeCost)}`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-slate-400">
        Transparency notice: Membership plan fees unlock access to task tiers matching each assignment&apos;s complexity and payout bracket. All submitted tasks remain subject to quality review before rewards credit to your wallet.
      </p>
    </div>
  );
}
