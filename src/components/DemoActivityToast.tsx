import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CheckCircle2, MapPin, X } from 'lucide-react';
import type { NotificationSettings, NotificationTemplate } from '../types/pesawave';
import { formatKES, formatRelativeTime } from '../utils/fintech';

interface ActiveDemoToast {
  id: number;
  fullName: string;
  action: 'deposit' | 'withdrawal' | 'task_approved' | 'referral';
  method: string;
  location?: string;
  amount: number;
  message?: string;
  source: 'demo_seed' | 'live_verified';
  createdAt: number;
  exiting: boolean;
}

interface DemoActivityToastProps {
  templates: NotificationTemplate[];
  settings: NotificationSettings;
}

const ACTION_LABEL: Record<ActiveDemoToast['action'], string> = {
  withdrawal: 'Withdrawal',
  task_approved: 'Task Approved',
  referral: 'Referral Bonus',
  deposit: 'Deposit',
};

export function DemoActivityToast({ templates, settings }: DemoActivityToastProps) {
  const [toast, setToast] = useState<ActiveDemoToast | null>(null);
  const [dismissedByUser, setDismissedByUser] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const indexRef = useRef(0);
  const seqRef = useRef(1);

  const activeTemplates = useMemo(
    () => templates.filter((t) => t.enabled),
    [templates]
  );

  useEffect(() => {
    if (!toast) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [toast]);

  useEffect(() => {
    if (!settings.enabled || dismissedByUser || activeTemplates.length === 0) {
      setToast(null);
      return;
    }

    let cancelled = false;
    let spawnTimer = 0;
    let exitTimer = 0;
    let clearTimer = 0;

    const showNext = () => {
      if (cancelled) return;
      const tpl = activeTemplates[indexRef.current % activeTemplates.length];
      indexRef.current += 1;

      const createdAt = tpl.createdAt ? new Date(tpl.createdAt).getTime() : Date.now();
      setNowTick(Date.now());
      setToast({
        id: seqRef.current++,
        fullName: tpl.fullName || tpl.firstNameInitial,
        action: tpl.action,
        method: tpl.method || 'M-Pesa',
        location: tpl.location,
        amount: tpl.amount,
        message: tpl.message,
        source: tpl.source === 'live_verified' ? 'live_verified' : 'demo_seed',
        createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
        exiting: false,
      });

      exitTimer = window.setTimeout(() => {
        if (!cancelled) {
          setToast((prev) => (prev ? { ...prev, exiting: true } : null));
        }
      }, 4500);

      clearTimer = window.setTimeout(() => {
        if (!cancelled) {
          setToast(null);
        }
      }, 4800);

      const minMs = Math.max(5500, settings.minIntervalSec * 1000);
      const maxMs = Math.max(minMs, settings.maxIntervalSec * 1000);
      const delayMs = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
      spawnTimer = window.setTimeout(showNext, delayMs);
    };

    spawnTimer = window.setTimeout(showNext, 2800);

    return () => {
      cancelled = true;
      window.clearTimeout(spawnTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(clearTimer);
    };
  }, [settings.enabled, settings.minIntervalSec, settings.maxIntervalSec, dismissedByUser, activeTemplates]);

  if (!toast || !settings.enabled || dismissedByUser) return null;

  const isLive = toast.source === 'live_verified';

  return (
    <aside
      aria-live="polite"
      aria-label="Payment activity notification"
      className={`fixed bottom-4 left-4 z-40 hidden sm:block w-[340px] rounded-xl border border-slate-700/70 bg-[#0A1428]/95 p-3.5 text-slate-100 shadow-2xl backdrop-blur-md ${
        toast.exiting ? 'pw-toast-exit' : 'pw-toast-enter'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            isLive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[#2563EB]/20 text-[#38BDF8]'
          }`}
        >
          {isLive || toast.action === 'task_approved' || toast.action === 'referral' ? (
            <CheckCircle2
              className={`h-4 w-4 ${isLive ? 'text-emerald-400' : 'text-[#F0C954]'}`}
              aria-hidden="true"
            />
          ) : (
            <BellRing className="h-4 w-4" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-semibold ${
                isLive ? 'text-emerald-400' : 'text-[#F0C954]'
              }`}
            >
              {isLive ? 'Verified payout' : 'Recent activity'}
            </span>
            <button
              type="button"
              onClick={() => setDismissedByUser(true)}
              aria-label="Dismiss payment popups"
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="truncate text-xs font-bold text-white">{toast.fullName}</p>
            <span className="font-mono text-xs font-bold text-[#F0C954] tabular-nums shrink-0">
              {formatKES(toast.amount)}
            </span>
          </div>

          <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
            {ACTION_LABEL[toast.action]} · {toast.method}
          </p>

          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            {toast.location && (
              <>
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{toast.location} ·</span>
              </>
            )}
            <span>{formatRelativeTime(toast.createdAt, nowTick)}</span>
          </p>
        </div>
      </div>
    </aside>
  );
}
