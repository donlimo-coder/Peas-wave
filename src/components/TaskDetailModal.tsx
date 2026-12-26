import { useState } from 'react';
import { CheckCircle2, Clock, Loader2, Lock, ShieldCheck, Users, X } from 'lucide-react';
import type { PlatformSettings, TaskItem, TaskSubmission, UserProfile } from '../types/pesawave';
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from '../utils/tasks';
import {
  calculateUpgradeCostKes,
  canAccessTask,
  getDefaultPlans,
  getPlanLabel,
  resolveTaskRequiredPlan,
} from '../utils/plans';
import { formatKES } from '../utils/fintech';

interface TaskDetailModalProps {
  task: TaskItem;
  authToken: string | null;
  currentUser?: UserProfile | null;
  platformSettings?: PlatformSettings;
  onClose: () => void;
  onRequireAuth: () => void;
  onUpgradePlan?: () => void;
  onSubmitted: (submission: TaskSubmission, updatedTask: TaskItem, updatedUser: UserProfile) => void;
}

export function TaskDetailModal({
  task,
  authToken,
  currentUser,
  platformSettings,
  onClose,
  onRequireAuth,
  onUpgradePlan,
  onSubmitted,
}: TaskDetailModalProps) {
  const [evidenceText, setEvidenceText] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requiredPlan = resolveTaskRequiredPlan(task);
  const plans = getDefaultPlans(platformSettings);
  const hasAccess = canAccessTask(currentUser?.planTier, requiredPlan);
  const upgradeCost = calculateUpgradeCostKes(currentUser?.planTier, requiredPlan, plans);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(task.id)}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          evidenceText,
          evidenceUrl: evidenceUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        submission?: TaskSubmission;
        updatedTask?: TaskItem;
        updatedUser?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.submission || !data.updatedTask || !data.updatedUser) {
        setError(data.error || 'Could not submit your task evidence.');
        return;
      }
      onSubmitted(data.submission, data.updatedTask, data.updatedUser);
    } catch {
      setError('Network error while submitting task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030711]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="pw-view-enter relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700/60 bg-[#0A1428] p-6 sm:p-7 text-slate-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close task details"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 pr-8">
          <span className="font-medium text-[#38BDF8]">{CATEGORY_LABELS[task.category]}</span>
          <span aria-hidden="true">·</span>
          <span>{DIFFICULTY_LABELS[task.difficulty]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#F0C954]">{getPlanLabel(requiredPlan)} Plan</span>
          <span aria-hidden="true">·</span>
          <span>{task.fundingStatus === 'funded_live' ? 'Funded live task' : 'Funded task'}</span>
        </div>

        <h2
          id="task-modal-title"
          className="mt-2 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance]"
        >
          {task.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{task.shortDescription}</p>

        {/* Key payout strip */}
        <div className="mt-5 grid grid-cols-3 gap-4 border-y border-white/10 py-4">
          <div>
            <p className="text-[11px] text-slate-400">Task Payout</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#F0C954] tabular-nums">
              {formatKES(task.rewardKes)}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Est. Time
            </p>
            <p className="mt-1 font-mono text-base font-medium text-white tabular-nums">
              {task.estimatedMinutes} min
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-[11px] text-slate-400">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Open Slots
            </p>
            <p className="mt-1 font-mono text-base font-medium text-white tabular-nums">
              {task.remainingSlots} / {task.totalSlots}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">Task Instructions</h3>
            <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300 list-decimal pl-4">
              {task.instructions.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-white">Requirements</h3>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-300">
              {task.requirements.map((req, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#F0C954]" aria-hidden="true" />
              Sponsor: {task.sponsorLabel}
            </p>
          </div>
        </div>

        {/* Submission form */}
        <form onSubmit={handleSubmit} className="mt-6 border-t border-white/10 pt-5 space-y-4">
          {authToken && !hasAccess ? (
            <div className="rounded-xl border border-[#F0C954]/35 bg-[#F0C954]/10 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 text-[#F0C954] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-white">
                    Requires {getPlanLabel(requiredPlan)} Plan
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-200">
                    Your account is currently on the <strong>{getPlanLabel(currentUser?.planTier)}</strong> plan. Upgrade to{' '}
                    <strong>{getPlanLabel(requiredPlan)}</strong> to unlock submissions for this task.
                    {currentUser?.planTier && currentUser.planTier !== 'free'
                      ? ` Pay only the transparent upgrade difference of ${formatKES(upgradeCost)}.`
                      : ` One-time activation fee: ${formatKES(upgradeCost)}.`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
                >
                  Keep Browsing
                </button>
                <button
                  type="button"
                  onClick={() => (onUpgradePlan ? onUpgradePlan() : onClose())}
                  className="rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48]"
                >
                  Upgrade to {getPlanLabel(requiredPlan)} Plan ({formatKES(upgradeCost)})
                </button>
              </div>
            </div>
          ) : authToken ? (
            <>
              <div>
                <label htmlFor="task-evidence" className="block text-xs font-medium text-slate-200">
                  Submit Work Evidence
                </label>
                <p className="mt-0.5 text-[11px] text-slate-400">{task.evidencePrompt}</p>
                <textarea
                  id="task-evidence"
                  rows={4}
                  value={evidenceText}
                  onChange={(e) => {
                    setEvidenceText(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your structured results, ratings, or verification notes..."
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/20"
                />
              </div>
              <div>
                <label htmlFor="task-evidence-url" className="block text-xs font-medium text-slate-200">
                  Supporting Link <span className="font-normal text-slate-500">(optional HTTPS URL)</span>
                </label>
                <input
                  id="task-evidence-url"
                  type="url"
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
              {error && (
                <p role="alert" className="text-xs font-medium text-red-400">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || task.remainingSlots <= 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] transition-colors hover:bg-[#e5be48] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  {task.remainingSlots <= 0 ? 'Slots Full' : `Submit Evidence (${formatKES(task.rewardKes)})`}
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-300">
                Sign in or open a free account to reserve a slot and earn{' '}
                <strong className="text-[#F0C954]">{formatKES(task.rewardKes)}</strong> upon approval.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] whitespace-nowrap"
              >
                Sign In to Start Task
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
