import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  Share2,
  Shield,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AdminOverview,
  NotificationSettings,
  NotificationTemplate,
  PaidPlanTier,
  PlatformSettings,
  TaskCategory,
  TaskDifficulty,
  TransactionStatus,
} from '../types/pesawave';
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from '../utils/tasks';
import { getPlanLabel, resolveTaskRequiredPlan } from '../utils/plans';
import { formatKES, formatRelativeTime } from '../utils/fintech';
import { BrandLogo } from './BrandLogo';
import { LiveClock } from './LiveClock';

interface AdminDashboardProps {
  onBack: () => void;
  onNotificationsUpdated: (
    templates: NotificationTemplate[],
    settings: NotificationSettings
  ) => void;
  onTasksChanged?: () => void;
  onSettingsChanged?: (settings: PlatformSettings) => void;
  onNotify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}

type AdminTab =
  | 'overview'
  | 'tasks'
  | 'submissions'
  | 'withdrawals'
  | 'users'
  | 'referrals'
  | 'support'
  | 'notifications'
  | 'audit'
  | 'settings';

export function AdminDashboard({
  onBack,
  onNotificationsUpdated,
  onTasksChanged,
  onSettingsChanged,
  onNotify,
}: AdminDashboardProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [envPasscodeSet, setEnvPasscodeSet] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  // Create task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCat, setTaskCat] = useState<TaskCategory>('ai_training');
  const [taskDiff, setTaskDiff] = useState<TaskDifficulty>('beginner');
  const [taskPlan, setTaskPlan] = useState<PaidPlanTier>('basic');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskReward, setTaskReward] = useState('250');
  const [taskMinutes, setTaskMinutes] = useState('15');
  const [taskSlots, setTaskSlots] = useState('50');
  const [taskSponsor, setTaskSponsor] = useState('Funded Partner');

  // Payment popups DB form
  const [tplName, setTplName] = useState('');
  const [tplAction, setTplAction] = useState<'task_approved' | 'withdrawal' | 'deposit' | 'referral'>('withdrawal');
  const [tplMethod, setTplMethod] = useState<'M-Pesa' | 'Airtel Money' | 'Bank Transfer' | 'Task Wallet'>('M-Pesa');
  const [tplLocation, setTplLocation] = useState('Nairobi');
  const [tplAmount, setTplAmount] = useState('1200');

  // Editable settings form
  const [draftSettings, setDraftSettings] = useState<PlatformSettings | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (res.ok) {
          const data = (await res.json()) as { envPasscodeSet: boolean; claimed: boolean };
          setEnvPasscodeSet(data.envPasscodeSet);
          setClaimed(data.claimed);
        }
      } finally {
        setCheckingStatus(false);
      }
    })();
  }, []);

  const fetchOverview = useCallback(
    async (token: string) => {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as AdminOverview;
        setOverview(data);
        setDraftSettings(data.platformSettings);
        onNotificationsUpdated(data.templates, data.notificationSettings);
        onSettingsChanged?.(data.platformSettings);
      }
    },
    [onNotificationsUpdated, onSettingsChanged]
  );

  useEffect(() => {
    if (adminToken) {
      void fetchOverview(adminToken);
    }
  }, [adminToken, fetchOverview]);

  const isFirstRunClaim = !envPasscodeSet && !claimed;

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (isFirstRunClaim && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = isFirstRunClaim ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !body.token) {
        setAuthError(body.error || 'Could not authenticate admin access.');
        return;
      }
      setClaimed(true);
      setAdminToken(body.token);
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/tasks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: taskTitle,
        category: taskCat,
        difficulty: taskDiff,
        requiredPlan: taskPlan,
        shortDescription: taskDesc,
        rewardKes: Number(taskReward),
        estimatedMinutes: Number(taskMinutes),
        totalSlots: Number(taskSlots),
        sponsorLabel: taskSponsor,
        fundingStatus: 'funded_demo',
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      onNotify(body.error || 'Could not create task.', 'error');
      return;
    }
    setTaskTitle('');
    setTaskDesc('');
    onNotify('New funded task published to marketplace.', 'success');
    onTasksChanged?.();
    void fetchOverview(adminToken);
  };

  const toggleTaskPublished = async (id: string, published: boolean) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ published }),
    });
    if (res.ok) {
      onNotify(published ? 'Task published.' : 'Task paused.', 'info');
      onTasksChanged?.();
      void fetchOverview(adminToken);
    }
  };

  const reviewSubmission = async (id: string, decision: 'approved' | 'rejected') => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        decision,
        reviewNote:
          decision === 'approved'
            ? 'Verified and approved by Admin Operations.'
            : 'Please resubmit with clearer supporting evidence.',
      }),
    });
    if (res.ok) {
      onNotify(
        decision === 'approved'
          ? 'Submission approved and member wallet credited.'
          : 'Submission rejected and task slot restored.',
        decision === 'approved' ? 'success' : 'info'
      );
      onTasksChanged?.();
      void fetchOverview(adminToken);
    }
  };

  const updateWithdrawal = async (ref: string, status: TransactionStatus) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/withdrawals/${encodeURIComponent(ref)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status,
        note: `Updated to ${status} by Admin Operations.`,
      }),
    });
    if (res.ok) {
      onNotify(`Withdrawal ${ref} updated to ${status}.`, status === 'failed' ? 'info' : 'success');
      void fetchOverview(adminToken);
    }
  };

  const reviewManualPayment = async (ref: string, decision: 'approve' | 'reject') => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/payments/${encodeURIComponent(ref)}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        decision,
        note:
          decision === 'approve'
            ? 'Verified via WhatsApp support.'
            : 'Payment could not be matched. Please share clear M-Pesa transaction details.',
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      onNotify(body.error || 'Could not update payment.', 'error');
      return;
    }
    onNotify(
      decision === 'approve'
        ? `Payment ${ref} verified and credited/activated.`
        : `Payment ${ref} marked rejected.`,
      decision === 'approve' ? 'success' : 'info'
    );
    void fetchOverview(adminToken);
  };

  const toggleUserStatus = async (userId: string, nextStatus: 'active' | 'suspended') => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      onNotify(`User marked ${nextStatus}.`, 'success');
      void fetchOverview(adminToken);
    }
  };

  const toggleUserVerified = async (userId: string, verified: boolean) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ verified }),
    });
    if (res.ok) {
      onNotify(verified ? 'User account verified.' : 'Verification removed.', 'success');
      void fetchOverview(adminToken);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !draftSettings) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(draftSettings),
    });
    if (res.ok) {
      onNotify('Platform settings updated and recorded in audit trail.', 'success');
      void fetchOverview(adminToken);
    }
  };

  const addTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/notifications/template', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        fullName: tplName,
        action: tplAction,
        method: tplMethod,
        location: tplLocation,
        amount: Number(tplAmount),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      onNotify(body.error || 'Could not add payment popup record.', 'error');
      return;
    }
    setTplName('');
    onNotify('Payment popup record saved to database.', 'success');
    void fetchOverview(adminToken);
  };

  const toggleTemplateEnabled = async (id: string, nextEnabled: boolean) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/notifications/template/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ enabled: nextEnabled }),
    });
    if (res.ok) {
      onNotify(nextEnabled ? 'Popup record enabled.' : 'Popup record paused.', 'info');
      void fetchOverview(adminToken);
    }
  };

  const deleteTemplate = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/notifications/template/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      onNotify('Payment popup record removed.', 'info');
      void fetchOverview(adminToken);
    }
  };

  const toggleTicketResolved = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/support/${encodeURIComponent(id)}/resolve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      onNotify('Ticket status updated.', 'success');
      void fetchOverview(adminToken);
    }
  };

  // --- Gate ---
  if (!adminToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050B18] p-4 text-slate-100">
        <div className="pw-glass w-full max-w-md rounded-2xl p-7 shadow-2xl">
          <div className="flex items-center justify-between">
            <BrandLogo tone="light" />
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          </div>
          <div className="mt-6 flex items-center gap-2 text-[#F0C954]">
            <Shield className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">PESAWAVE Operations Console</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-white">
            {checkingStatus
              ? 'Checking access...'
              : isFirstRunClaim
                ? 'Set up Admin Password'
                : 'Admin Sign In'}
          </h1>
          <p className="mt-1.5 text-xs text-slate-400">
            {isFirstRunClaim
              ? 'No ADMIN_PASSCODE secret is set. Create a password for this preview session (hashed server-side with scrypt).'
              : 'Enter your administrator passcode to review submissions, payouts, users, and audit logs.'}
          </p>
          {!checkingStatus && (
            <form onSubmit={handleAdminAuth} className="mt-5 space-y-3.5" noValidate>
              <div>
                <label htmlFor="admin-pass" className="block text-xs font-medium text-slate-300">
                  {isFirstRunClaim ? 'Choose Admin Password' : 'Admin Password'}
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                />
              </div>
              {isFirstRunClaim && (
                <div>
                  <label htmlFor="admin-pass-confirm" className="block text-xs font-medium text-slate-300">
                    Confirm Admin Password
                  </label>
                  <input
                    id="admin-pass-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              )}
              {authError && (
                <p role="alert" className="text-xs font-medium text-red-400">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F0C954] px-4 py-2.5 text-sm font-bold text-[#050B18] hover:bg-[#e5be48] disabled:opacity-60"
              >
                {authLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isFirstRunClaim ? 'Claim & Open Admin Portal' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const withdrawalRows = (overview?.transactions ?? []).filter((t) => t.type === 'withdrawal');
  const incomingPochiRows = (overview?.transactions ?? []).filter(
    (t) =>
      (t.type === 'deposit' || t.type === 'plan_activation' || t.type === 'activation_fee') &&
      (t.method === 'pochi_la_biashara' || t.status === 'pending')
  );
  const pendingPochiCount = incomingPochiRows.filter((t) => t.status === 'pending').length;

  const navTabs: Array<{ id: AdminTab; label: string; icon: typeof Activity }> = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'submissions', label: `Submissions (${overview?.metrics.pendingSubmissions ?? 0})`, icon: ClipboardCheck },
    { id: 'tasks', label: 'Tasks', icon: Briefcase },
    {
      id: 'withdrawals',
      label: `Payments (${(overview?.metrics.pendingWithdrawals ?? 0) + pendingPochiCount})`,
      icon: Wallet,
    },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'referrals', label: 'Referrals', icon: Share2 },
    { id: 'support', label: 'Support', icon: MessageSquare },
    { id: 'notifications', label: 'Payment Popups', icon: Bell },
    { id: 'audit', label: 'Audit Trail', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0A1428]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandLogo tone="light" />
            <span className="hidden sm:inline text-xs text-slate-400">· Admin Operations</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden md:inline">
              <LiveClock tone="light" />
            </span>
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
            >
              Public Site
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0A1428] p-1.5">
          {navTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === item.id ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {!overview ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="pw-skeleton h-28 rounded-2xl" />
            ))}
          </div>
        ) : (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="pw-glass rounded-2xl p-5">
                    <p className="text-xs text-slate-400">Members</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      {overview.metrics.totalUsers}
                    </p>
                    <p className="mt-1 text-[11px] text-[#38BDF8]">
                      {overview.metrics.verifiedUsers} verified · {overview.metrics.suspendedUsers} suspended
                    </p>
                  </div>
                  <div className="pw-glass rounded-2xl p-5">
                    <p className="text-xs text-slate-400">Pending Submissions</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-[#F0C954] tabular-nums">
                      {overview.metrics.pendingSubmissions}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {overview.metrics.approvedSubmissions} approved total
                    </p>
                  </div>
                  <div className="pw-glass rounded-2xl p-5">
                    <p className="text-xs text-slate-400">Pending Withdrawals</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                      {overview.metrics.pendingWithdrawals}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Completed volume: {formatKES(overview.metrics.demoVolume + overview.metrics.liveVolume)}
                    </p>
                  </div>
                  <div className="pw-glass rounded-2xl p-5">
                    <p className="text-xs text-slate-400">Published Tasks</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      {overview.metrics.publishedTasks}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Referral rewards paid: {formatKES(overview.metrics.totalReferralRewardsKes)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="pw-glass rounded-2xl overflow-hidden lg:col-span-7">
                    <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                      <div>
                        <h2 className="font-display text-sm font-bold text-white">Action Queue — Submissions</h2>
                        <p className="text-[11px] text-slate-400">Latest work waiting for quality approval</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('submissions')}
                        className="text-xs font-semibold text-[#38BDF8] hover:text-white"
                      >
                        Review all →
                      </button>
                    </div>
                    <ul className="divide-y divide-white/10 text-xs">
                      {overview.submissions.slice(0, 4).map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-white">{s.taskTitle}</p>
                            <p className="text-slate-400">
                              {s.userName} · <span className="capitalize">{s.status}</span>
                            </p>
                          </div>
                          <span className="font-mono font-bold text-[#F0C954] whitespace-nowrap">
                            {formatKES(s.rewardKes)}
                          </span>
                        </li>
                      ))}
                      {overview.submissions.length === 0 && (
                        <li className="px-5 py-6 text-center text-slate-400">No submissions recorded yet.</li>
                      )}
                    </ul>
                  </div>

                  <div className="pw-glass rounded-2xl overflow-hidden lg:col-span-5">
                    <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                      <div>
                        <h2 className="font-display text-sm font-bold text-white">Recent Audit Events</h2>
                        <p className="text-[11px] text-slate-400">Latest financial &amp; review actions</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('audit')}
                        className="text-xs font-semibold text-[#38BDF8] hover:text-white"
                      >
                        Full trail →
                      </button>
                    </div>
                    <ul className="divide-y divide-white/10 text-xs">
                      {overview.auditLogs.slice(0, 4).map((log) => (
                        <li key={log.id} className="px-5 py-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-[#F0C954]">{log.action}</span>
                            <span className="text-[11px] text-slate-400">{formatRelativeTime(log.createdAt)}</span>
                          </div>
                          <p className="text-slate-300 leading-snug">{log.summary}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <div>
                      <h2 className="font-display text-sm font-bold text-white">Recent Withdrawal Requests</h2>
                      <p className="text-[11px] text-slate-400">Requests remain Processing until settlement confirmation</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('withdrawals')}
                      className="text-xs font-semibold text-[#38BDF8] hover:text-white"
                    >
                      Manage payouts →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-[11px] text-slate-400">
                        <tr>
                          <th className="px-5 py-2.5 font-medium">Reference</th>
                          <th className="px-5 py-2.5 font-medium">Member</th>
                          <th className="px-5 py-2.5 font-medium">Destination</th>
                          <th className="px-5 py-2.5 font-medium">Status</th>
                          <th className="px-5 py-2.5 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {withdrawalRows.slice(0, 4).map((w) => (
                          <tr key={w.id}>
                            <td className="px-5 py-3 font-mono text-slate-300">{w.reference}</td>
                            <td className="px-5 py-3 text-white">{w.userName}</td>
                            <td className="px-5 py-3 font-mono text-slate-400">{w.phone}</td>
                            <td className="px-5 py-3 capitalize text-[#38BDF8]">{w.status}</td>
                            <td className="px-5 py-3 text-right font-mono font-semibold text-[#F0C954] tabular-nums">
                              {formatKES(w.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'submissions' && (
              <div className="pw-glass rounded-2xl overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Submission Review Queue
                  </h2>
                  <p className="text-xs text-slate-400">
                    Approving atomically credits the member&apos;s balance, logs an audit entry, and credits eligible referral bonuses.
                  </p>
                </div>
                <div className="divide-y divide-white/10">
                  {overview.submissions.map((s) => (
                    <div key={s.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-white">{s.taskTitle}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-[#38BDF8]">{s.userName}</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-mono text-[#F0C954]">{formatKES(s.rewardKes)}</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{s.evidenceText}</p>
                        {s.evidenceUrl && (
                          <a
                            href={s.evidenceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-xs text-[#38BDF8] hover:underline break-all"
                          >
                            {s.evidenceUrl}
                          </a>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {s.status === 'pending_review' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void reviewSubmission(s.id, 'approved')}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void reviewSubmission(s.id, 'rejected')}
                              className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={`text-xs font-semibold capitalize ${
                              s.status === 'approved' ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {s.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'tasks' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <form onSubmit={handleCreateTask} className="pw-glass rounded-2xl p-6 space-y-3.5 lg:col-span-5">
                  <h2 className="font-display text-base font-bold text-white">Publish New Task</h2>
                  <input
                    type="text"
                    placeholder="Task title (min 5 chars)"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={taskCat}
                      onChange={(e) => setTaskCat(e.target.value as TaskCategory)}
                      aria-label="Task category"
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 text-xs text-white"
                    >
                      {(Object.entries(CATEGORY_LABELS) as Array<[TaskCategory, string]>).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={taskDiff}
                      onChange={(e) => setTaskDiff(e.target.value as TaskDifficulty)}
                      aria-label="Task difficulty"
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 text-xs text-white"
                    >
                      {(Object.entries(DIFFICULTY_LABELS) as Array<[TaskDifficulty, string]>).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={taskPlan}
                      onChange={(e) => setTaskPlan(e.target.value as PaidPlanTier)}
                      aria-label="Required membership plan"
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 text-xs text-[#F0C954]"
                    >
                      <option value="basic">Basic Plan</option>
                      <option value="pro">Pro Plan</option>
                      <option value="elite">Elite Plan</option>
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Short description (min 15 chars)"
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      placeholder="KES"
                      value={taskReward}
                      onChange={(e) => setTaskReward(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
                    />
                    <input
                      type="number"
                      placeholder="Mins"
                      value={taskMinutes}
                      onChange={(e) => setTaskMinutes(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
                    />
                    <input
                      type="number"
                      placeholder="Slots"
                      value={taskSlots}
                      onChange={(e) => setTaskSlots(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Sponsor / Funding Label"
                    value={taskSponsor}
                    onChange={(e) => setTaskSponsor(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F0C954] px-4 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Publish Task
                  </button>
                </form>

                <div className="pw-glass rounded-2xl overflow-hidden lg:col-span-7">
                  <div className="border-b border-white/10 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-white">
                      All Tasks ({overview.tasks.length})
                    </h2>
                  </div>
                  <ul className="divide-y divide-white/10">
                    {overview.tasks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{t.title}</p>
                          <p className="text-slate-400">
                            {CATEGORY_LABELS[t.category]} · <span className="text-[#F0C954]">{getPlanLabel(resolveTaskRequiredPlan(t))}</span> · {formatKES(t.rewardKes)} · {t.remainingSlots}/{t.totalSlots} slots
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void toggleTaskPublished(t.id, !t.published)}
                          className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/5"
                        >
                          {t.published ? 'Pause' : 'Publish'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {tab === 'withdrawals' && (
              <div className="space-y-6">
                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="border-b border-white/10 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-white">
                        Incoming Payments ({pendingPochiCount} pending)
                      </h2>
                      <p className="text-xs text-slate-400">
                        Verify incoming payments via WhatsApp{' '}
                        <span className="font-mono text-[#25D366]">
                          {overview.platformSettings.whatsappNumber || '0769014233'}
                        </span>
                        . Approving atomically credits wallet deposits or activates membership plans.
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Reference</th>
                          <th className="px-5 py-3 font-medium">Member</th>
                          <th className="px-5 py-3 font-medium">Purpose</th>
                          <th className="px-5 py-3 font-medium">M-Pesa Code / Phone</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium text-right">Amount</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {incomingPochiRows.map((tx) => (
                          <tr key={tx.reference}>
                            <td className="px-5 py-3.5 font-mono text-white whitespace-nowrap">{tx.reference}</td>
                            <td className="px-5 py-3.5 text-slate-200 whitespace-nowrap">{tx.userName}</td>
                            <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap capitalize">
                              {tx.type === 'plan_activation'
                                ? `${getPlanLabel(tx.planTier)} Plan`
                                : tx.type.replace('_', ' ')}
                            </td>
                            <td className="px-5 py-3.5 text-slate-300 max-w-[200px]">
                              <span className="block font-mono text-[#F0C954] truncate">
                                {tx.mpesaCode || 'Awaiting code'}
                              </span>
                              <span className="block font-mono text-[11px] text-slate-400">{tx.phone}</span>
                            </td>
                            <td className="px-5 py-3.5 font-medium whitespace-nowrap capitalize">
                              <span
                                className={
                                  tx.status === 'completed'
                                    ? 'text-emerald-400'
                                    : tx.status === 'failed'
                                      ? 'text-red-400'
                                      : 'text-[#F0C954]'
                                }
                              >
                                {tx.status === 'completed' ? 'Verified' : tx.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#F0C954] tabular-nums whitespace-nowrap">
                              {formatKES(tx.amount)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                              {tx.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void reviewManualPayment(tx.reference, 'approve')}
                                    className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                                  >
                                    {tx.type === 'plan_activation' ? 'Approve & Activate' : 'Approve & Credit'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void reviewManualPayment(tx.reference, 'reject')}
                                    className="rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/10"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                        {incomingPochiRows.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                              No incoming payments recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="border-b border-white/10 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-white">Withdrawal Monitoring</h2>
                    <p className="text-xs text-slate-400">
                      Mark Failed to automatically refund deducted amount + fee back to the member wallet.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Reference</th>
                          <th className="px-5 py-3 font-medium">Member</th>
                          <th className="px-5 py-3 font-medium">Method</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium text-right">Amount</th>
                          <th className="px-5 py-3 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {withdrawalRows.map((tx) => (
                          <tr key={tx.reference}>
                            <td className="px-5 py-3.5 font-mono text-white whitespace-nowrap">{tx.reference}</td>
                            <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">{tx.userName}</td>
                            <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap capitalize">
                              {tx.method.replace('_', ' ')}
                            </td>
                            <td className="px-5 py-3.5 font-medium whitespace-nowrap capitalize text-[#38BDF8]">
                              {tx.status === 'completed' ? 'Successful' : tx.status}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#F0C954] tabular-nums whitespace-nowrap">
                              {formatKES(tx.amount)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                              {tx.status !== 'completed' && tx.status !== 'failed' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void updateWithdrawal(tx.reference, 'completed')}
                                    className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                                  >
                                    Mark Paid
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void updateWithdrawal(tx.reference, 'failed')}
                                    className="rounded border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/10"
                                  >
                                    Fail &amp; Refund
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'users' && (
              <div className="pw-glass rounded-2xl overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-white">Member Management</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-slate-400">
                      <tr>
                        <th className="px-5 py-3 font-medium">Name</th>
                        <th className="px-5 py-3 font-medium">Country</th>
                        <th className="px-5 py-3 font-medium">Plan</th>
                        <th className="px-5 py-3 font-medium">Verified</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Balance</th>
                        <th className="px-5 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {overview.users.map((u) => (
                        <tr key={u.id}>
                          <td className="px-5 py-3.5 text-white font-medium whitespace-nowrap">
                            {u.fullName}
                            <span className="block text-[11px] font-normal text-slate-400">{u.email}</span>
                          </td>
                          <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">{u.country || 'Kenya'}</td>
                          <td className="px-5 py-3.5 font-medium text-[#F0C954] whitespace-nowrap">
                            {getPlanLabel(u.planTier)}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className={u.verified ? 'text-emerald-400' : 'text-[#F0C954]'}>
                              {u.verified ? 'Verified' : 'Unverified'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap capitalize">
                            <span className={u.status === 'active' ? 'text-emerald-400' : 'text-red-400'}>
                              {u.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-white tabular-nums whitespace-nowrap">
                            {formatKES(u.balance)}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => void toggleUserVerified(u.id, !u.verified)}
                              className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-[#38BDF8] hover:bg-white/5"
                            >
                              {u.verified ? 'Unverify' : 'Verify'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                              className="rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/5"
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'referrals' && (
              <div className="pw-glass rounded-2xl overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Referral Ledger ({overview.referrals.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/5 text-slate-400">
                      <tr>
                        <th className="px-5 py-3 font-medium">Invited User</th>
                        <th className="px-5 py-3 font-medium">Country</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium text-right">Reward</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {overview.referrals.map((r) => (
                        <tr key={r.id}>
                          <td className="px-5 py-3.5 text-white font-medium">{r.referredUserName}</td>
                          <td className="px-5 py-3.5 text-slate-400">{r.referredCountry}</td>
                          <td className="px-5 py-3.5 capitalize text-[#38BDF8]">{r.status.replace('_', ' ')}</td>
                          <td className="px-5 py-3.5 text-right font-mono text-[#F0C954] tabular-nums">
                            {formatKES(r.rewardKes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'support' && (
              <div className="pw-glass rounded-2xl overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Support Tickets ({overview.supportTickets.length})
                  </h2>
                </div>
                <ul className="divide-y divide-white/10">
                  {overview.supportTickets.map((t) => (
                    <li key={t.id} className="p-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-white">
                          {t.name} · <span className="font-normal text-slate-400">{t.email} · {t.topic}</span>
                        </p>
                        <p className="text-xs text-slate-300">{t.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleTicketResolved(t.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        {t.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <form onSubmit={addTemplate} className="pw-glass rounded-2xl p-6 space-y-3 lg:col-span-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">Payment Popups Database</h2>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Add full-name records shown in the floating notification feed. Approved payouts are added automatically for consenting members.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="popup-fullname" className="block text-[11px] font-medium text-slate-300">
                      Full Name
                    </label>
                    <input
                      id="popup-fullname"
                      type="text"
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="e.g. Peter Ochieng"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="popup-action" className="block text-[11px] font-medium text-slate-300">
                        Action
                      </label>
                      <select
                        id="popup-action"
                        value={tplAction}
                        onChange={(e) =>
                          setTplAction(e.target.value as 'task_approved' | 'withdrawal' | 'deposit' | 'referral')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                      >
                        <option value="withdrawal">Withdrawal</option>
                        <option value="task_approved">Task Approved</option>
                        <option value="referral">Referral Bonus</option>
                        <option value="deposit">Deposit</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="popup-method" className="block text-[11px] font-medium text-slate-300">
                        Method
                      </label>
                      <select
                        id="popup-method"
                        value={tplMethod}
                        onChange={(e) =>
                          setTplMethod(e.target.value as 'M-Pesa' | 'Airtel Money' | 'Bank Transfer' | 'Task Wallet')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                      >
                        <option value="M-Pesa">M-Pesa</option>
                        <option value="Airtel Money">Airtel Money</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Task Wallet">Task Wallet</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="popup-amount" className="block text-[11px] font-medium text-slate-300">
                        Amount (KES)
                      </label>
                      <input
                        id="popup-amount"
                        type="number"
                        value={tplAmount}
                        onChange={(e) => setTplAmount(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="popup-location" className="block text-[11px] font-medium text-slate-300">
                        City / Location
                      </label>
                      <input
                        id="popup-location"
                        type="text"
                        value={tplLocation}
                        onChange={(e) => setTplLocation(e.target.value)}
                        placeholder="Nairobi"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    Save to Popup Database
                  </button>
                </form>

                <div className="pw-glass rounded-2xl overflow-hidden lg:col-span-8">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 text-xs">
                    <span className="font-semibold text-white">
                      Stored Records ({overview.templates.length})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Persisted in server database
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-[11px] text-slate-400">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Name</th>
                          <th className="px-4 py-2.5 font-medium">Method &amp; City</th>
                          <th className="px-4 py-2.5 font-medium">Source</th>
                          <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                          <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {overview.templates.map((tpl) => (
                          <tr key={tpl.id} className={tpl.enabled ? '' : 'opacity-50'}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-white">{tpl.fullName || tpl.firstNameInitial}</p>
                              <p className="text-[11px] text-slate-400 capitalize">
                                {tpl.action.replace('_', ' ')}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-300">
                              <p>{tpl.method || 'M-Pesa'}</p>
                              <p className="text-[11px] text-slate-400">{tpl.location || 'Kenya'}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={
                                  tpl.source === 'live_verified'
                                    ? 'text-emerald-400 font-medium'
                                    : 'text-[#F0C954] font-medium'
                                }
                              >
                                {tpl.source === 'live_verified' ? 'Verified live' : 'Active record'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-white tabular-nums">
                              {formatKES(tpl.amount)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void toggleTemplateEnabled(tpl.id, !tpl.enabled)}
                                  className="rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/5"
                                >
                                  {tpl.enabled ? 'Pause' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteTemplate(tpl.id)}
                                  aria-label={`Remove popup ${tpl.fullName || tpl.firstNameInitial}`}
                                  className="text-slate-400 hover:text-red-400 p-1"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'audit' && (
              <div className="pw-glass rounded-2xl overflow-hidden">
                <div className="border-b border-white/10 px-5 py-4">
                  <h2 className="font-display text-base font-bold text-white">Immutable Financial Audit Trail</h2>
                </div>
                <ul className="divide-y divide-white/10 text-xs">
                  {overview.auditLogs.map((log) => (
                    <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                      <div>
                        <span className="font-mono font-semibold text-[#F0C954]">{log.action}</span>
                        <span className="mx-2 text-slate-500">·</span>
                        <span className="text-slate-200">{log.summary}</span>
                      </div>
                      <span className="text-slate-400 whitespace-nowrap">
                        {log.actor} · {formatRelativeTime(log.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === 'settings' && draftSettings && (
              <form onSubmit={saveSettings} className="pw-glass rounded-2xl p-6 max-w-2xl space-y-4 text-xs">
                <h2 className="font-display text-lg font-bold text-white">Platform Fees &amp; Contact Settings</h2>
                <label className="flex items-center gap-2.5 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.activationFeeEnabled}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, activationFeeEnabled: e.target.checked })
                    }
                  />
                  <span>Show transparent KES account activation fee during registration</span>
                </label>
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <p className="text-xs font-semibold text-white">Membership Plan Pricing (KES)</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-slate-400">Basic Plan (KES)</label>
                      <input
                        type="number"
                        value={draftSettings.basicPlanPriceKes}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, basicPlanPriceKes: Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400">Pro Plan (KES)</label>
                      <input
                        type="number"
                        value={draftSettings.proPlanPriceKes}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, proPlanPriceKes: Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400">Elite Plan (KES)</label>
                      <input
                        type="number"
                        value={draftSettings.elitePlanPriceKes}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, elitePlanPriceKes: Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-slate-400">Activation Fee (KES)</label>
                    <input
                      type="number"
                      value={draftSettings.activationFeeKes}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, activationFeeKes: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400">Referral Bonus (KES)</label>
                    <input
                      type="number"
                      value={draftSettings.referralRewardKes}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, referralRewardKes: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400">Min Withdrawal (KES)</label>
                    <input
                      type="number"
                      value={draftSettings.minWithdrawalKes}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, minWithdrawalKes: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-slate-400">Business Payment Number</label>
                    <input
                      type="text"
                      placeholder="0186482375"
                      value={draftSettings.pochiLaBiasharaNumber}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, pochiLaBiasharaNumber: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-[#F0C954]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400">Official WhatsApp Number</label>
                    <input
                      type="text"
                      placeholder="0769014233"
                      value={draftSettings.whatsappNumber}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-[#25D366]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400">Support Email</label>
                    <input
                      type="email"
                      value={draftSettings.supportEmail}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, supportEmail: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48]"
                >
                  Save Platform Settings
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
