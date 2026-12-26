import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  History,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Search,
  Share2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type {
  MemberDashboardData,
  PaidPlanTier,
  PlatformSettings,
  ReferralRecord,
  TaskItem,
  TaskSubmission,
  UserProfile,
  WalletNotification,
  WalletTransaction,
} from '../types/pesawave';
import {
  ACTIVITY_SERIES,
  AFRICAN_COUNTRIES,
  FOUNDER_AVATAR,
  KENYAN_COUNTIES,
} from '../data/demoData';
import { SUPABASE_SCHEMA_SQL, getSupabaseClientStatus } from '../lib/supabase';
import {
  DEFAULT_POCHI_NUMBER,
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  formatKES,
  formatRelativeTime,
  sanitizeCsvCell,
} from '../utils/fintech';
import { CATEGORY_LABELS, DIFFICULTY_LABELS, calculateReferralSummary } from '../utils/tasks';
import { canAccessTask, getPlanLabel, resolveTaskRequiredPlan } from '../utils/plans';
import { BrandLogo } from './BrandLogo';
import { LiveClock } from './LiveClock';
import { ActivityChart } from './ActivityChart';
import { PochiPaymentCard } from './PochiPaymentCard';
import { WithdrawalForm } from './WithdrawalForm';
import { PlansPanel } from './PlansPanel';
import { WhatsAppLogo } from './WhatsAppSupportButton';

type DashTab =
  | 'overview'
  | 'tasks'
  | 'plans'
  | 'submissions'
  | 'wallet'
  | 'deposit'
  | 'withdraw'
  | 'referrals'
  | 'notifications'
  | 'profile';

interface UserDashboardProps {
  authToken: string;
  initialUser: UserProfile;
  tasks: TaskItem[];
  initialTab?: 'overview' | 'plans';
  onUserUpdated?: (user: UserProfile) => void;
  onSelectTask: (task: TaskItem) => void;
  onLogout: () => void;
  onNotify: (message: string, kind?: 'success' | 'error' | 'info') => void;
  refreshSignal?: number;
}

export function UserDashboard({
  authToken,
  initialUser,
  tasks,
  initialTab = 'overview',
  onUserUpdated,
  onSelectTask,
  onLogout,
  onNotify,
  refreshSignal = 0,
}: UserDashboardProps) {
  const [tab, setTab] = useState<DashTab>(initialTab);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (initialTab === 'plans') {
      setTab('plans');
    }
  }, [initialTab, refreshSignal]);

  const [user, setUser] = useState<UserProfile>(initialUser);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [notifications, setNotifications] = useState<WalletNotification[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | undefined>();
  const [paystackMode, setPaystackMode] = useState<'live' | 'test' | 'sandbox_demo'>('sandbox_demo');
  const [loading, setLoading] = useState(true);

  // Chart controls
  const [chartRange, setChartRange] = useState<'7D' | '30D' | '90D'>('7D');
  const [chartVariant, setChartVariant] = useState<'earnings' | 'balance' | 'flow'>('earnings');

  // Search / filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [taskSearch, setTaskSearch] = useState('');

  // Profile form state
  const [profileName, setProfileName] = useState(initialUser.fullName);
  const [profilePhone, setProfilePhone] = useState(initialUser.phone);
  const [profileCounty, setProfileCounty] = useState(initialUser.county);
  const [profileCountry, setProfileCountry] = useState(initialUser.country || 'Kenya');
  const [publicFeedConsent, setPublicFeedConsent] = useState(initialUser.publicFeedConsent);
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedBusinessNum, setCopiedBusinessNum] = useState(false);
  const [preselectedPlan, setPreselectedPlan] = useState<PaidPlanTier | null>(null);

  const supabaseStatus = getSupabaseClientStatus();

  const fetchWallet = useCallback(async () => {
    try {
      const res = await fetch('/api/wallet', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as MemberDashboardData;
      setUser(data.user);
      setTransactions(data.transactions);
      setSubmissions(data.submissions ?? []);
      setReferrals(data.referrals ?? []);
      setNotifications(data.notifications);
      setPaystackMode(data.paystackMode);
      setPlatformSettings(data.platformSettings);
      setProfileName(data.user.fullName);
      setProfilePhone(data.user.phone);
      setProfileCounty(data.user.county);
      setProfileCountry(data.user.country || 'Kenya');
      setPublicFeedConsent(data.user.publicFeedConsent);
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void fetchWallet();
  }, [fetchWallet, refreshSignal]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const refSummary = useMemo(() => calculateReferralSummary(referrals), [referrals]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tx.reference.toLowerCase().includes(q) ||
        tx.phone.toLowerCase().includes(q) ||
        tx.providerMessage.toLowerCase().includes(q) ||
        tx.status.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, typeFilter]);

  const visibleTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (!t.published) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        CATEGORY_LABELS[t.category].toLowerCase().includes(q)
      );
    });
  }, [tasks, taskSearch]);

  const referralUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://pesawave.co.ke'}/?ref=${user.referralCode}`;

  const copyReferralLink = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      onNotify('Referral link copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      onNotify('Copy unavailable. Select the link manually.', 'info');
    }
  };

  const activationFeeKes = platformSettings?.basicPlanPriceKes ?? platformSettings?.activationFeeKes ?? 250;
  const businessNumber = platformSettings?.pochiLaBiasharaNumber || DEFAULT_POCHI_NUMBER;
  const whatsappNumber = platformSettings?.whatsappNumber || DEFAULT_WHATSAPP_NUMBER;
  const hasFinancialActivity =
    user.balance > 0 || user.totalEarnings > 0 || user.completedTasks > 0 || user.totalWithdrawals > 0;
  const needsActivation = user.planTier === 'free';
  const overviewJobs = useMemo(() => tasks.filter((t) => t.published), [tasks]);

  const copyBusinessNumber = async () => {
    try {
      await navigator.clipboard.writeText(businessNumber);
      setCopiedBusinessNum(true);
      onNotify(`Business number ${businessNumber} copied.`, 'success');
      window.setTimeout(() => setCopiedBusinessNum(false), 2000);
    } catch {
      onNotify('Copy unavailable. Please copy the number manually.', 'info');
    }
  };

  const openActivationCheckout = (plan: PaidPlanTier = 'basic') => {
    setPreselectedPlan(plan);
    setTab('plans');
  };

  const activationWaUrl = buildWhatsAppUrl(
    whatsappNumber,
    `Hello PESAWAVE Support, I would like to activate my account.\nName: ${user.fullName}\nEmail: ${user.email}\nActivation Fee: ${formatKES(activationFeeKes)}\nBusiness Number: ${businessNumber}`
  );

  const handleMarkAllRead = async () => {
    const res = await fetch('/api/wallet/notifications/read', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { notifications: WalletNotification[] };
      setNotifications(data.notifications);
      onNotify('All notifications marked as read.', 'info');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/wallet/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          fullName: profileName,
          phone: profilePhone,
          county: profileCounty,
          country: profileCountry,
          publicFeedConsent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        onNotify(data.error || 'Could not update profile.', 'error');
        return;
      }
      setUser(data.user);
      onNotify('Profile saved.', 'success');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Reference', 'Type', 'Environment', 'Amount (KES)', 'Fee (KES)', 'Status', 'Phone', 'Date'];
    const rows = filteredTransactions.map((tx) =>
      [tx.reference, tx.type, tx.environment, tx.amount, tx.fee, tx.status, tx.phone, tx.createdAt]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pesawave-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Transaction statement downloaded.', 'success');
  };

  const statusText = (s: WalletTransaction['status']) =>
    s === 'completed'
      ? 'Successful'
      : s === 'processing'
        ? 'Processing'
        : s === 'failed'
          ? 'Failed'
          : 'Pending';

  const statusColor = (s: WalletTransaction['status']) =>
    s === 'completed'
      ? 'text-emerald-400'
      : s === 'processing'
        ? 'text-[#38BDF8]'
        : s === 'failed'
          ? 'text-red-400'
          : 'text-[#F0C954]';

  const navItems: Array<{ id: DashTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tasks', label: 'Task Marketplace', icon: Briefcase },
    { id: 'plans', label: 'Plans & Upgrade', icon: Crown },
    { id: 'submissions', label: 'My Submissions', icon: History },
    { id: 'wallet', label: 'Wallet & Ledger', icon: Wallet },
    { id: 'deposit', label: 'Deposit', icon: ArrowDownLeft },
    { id: 'withdraw', label: 'Withdraw', icon: ArrowUpRight },
    { id: 'referrals', label: 'Referrals', icon: Share2 },
    { id: 'notifications', label: unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts', icon: Bell },
    { id: 'profile', label: 'Profile & Privacy', icon: User },
  ];

  const dynamicChartSeries = useMemo(() => {
    const base = ACTIVITY_SERIES[chartRange];
    return base.map((p, idx) =>
      idx === base.length - 1 ? { ...p, balance: user.balance } : p
    );
  }, [chartRange, user.balance]);

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100 lg:flex">
      {/* Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:shrink-0 border-r border-white/10 bg-[#0A1428]">
        <div className="flex h-16 items-center px-6 border-b border-white/10">
          <BrandLogo tone="light" />
        </div>
        <nav aria-label="Member navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl || FOUNDER_AVATAR}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover border border-white/20"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/30 font-display text-sm font-bold text-white">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
              <p className="truncate text-[11px] text-slate-400">
                {getPlanLabel(user.planTier)} Plan · {user.verified ? 'Verified' : 'Unverified'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-white/10 bg-[#050B18]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle member navigation"
              className="inline-flex lg:hidden rounded-lg border border-white/15 p-2 text-white"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-white">
                {navItems.find((i) => i.id === tab)?.label}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {user.verified ? 'Verified member' : 'Verification pending'} ·{' '}
                {paystackMode === 'live' ? 'Live payments' : 'Verified ledger'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex">
              <LiveClock tone="light" />
            </span>
            <button
              type="button"
              onClick={() => setTab('withdraw')}
              className="rounded-lg bg-[#F0C954] px-3.5 py-2 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] whitespace-nowrap"
            >
              Withdraw
            </button>
          </div>
        </header>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile member navigation"
            className="lg:hidden border-b border-white/10 bg-[#0A1428] px-4 py-3 grid grid-cols-2 gap-1.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                    tab === item.id ? 'bg-[#2563EB] text-white' : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onLogout}
              className="col-span-2 mt-1 flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-300"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </nav>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="pw-skeleton h-28 rounded-2xl" />
                ))}
              </div>
              <div className="pw-skeleton h-72 rounded-2xl" />
            </div>
          ) : (
            <div className="pw-view-enter space-y-6">
              {tab === 'overview' && (
                <>
                  {/* Primary Balance Summary */}
                  <div className="pw-glass rounded-2xl p-6 border-[#F0C954]/30">
                    <div className="flex flex-wrap items-center justify-between gap-6">
                      <div>
                        <p className="text-xs font-medium text-slate-400">Available Balance</p>
                        <p
                          data-testid="member-balance"
                          className="mt-1.5 font-mono text-4xl sm:text-5xl font-bold text-[#F0C954] tabular-nums tracking-tight"
                        >
                          {formatKES(user.balance, true)}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          {needsActivation
                            ? 'Account not yet activated. Pay the activation fee below to unlock paid jobs.'
                            : 'Ready for M-Pesa withdrawal.'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4 border-t border-white/10 pt-4 sm:border-t-0 sm:pt-0 w-full sm:w-auto">
                        <div>
                          <p className="text-[11px] text-slate-400">Total Earnings</p>
                          <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                            {formatKES(user.totalEarnings)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Pending</p>
                          <p className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                            {formatKES(user.pendingEarnings)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Completed Jobs</p>
                          <p className="mt-1 font-mono text-base font-bold text-[#38BDF8] tabular-nums">
                            {user.completedTasks}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-400">Account Plan</p>
                          <p className="mt-1 font-display text-base font-bold text-white">
                            {needsActivation ? 'Inactive' : getPlanLabel(user.planTier)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Activation Fee Card (shown right below balance until activated) */}
                  {needsActivation && (
                    <section
                      aria-labelledby="activation-fee-heading"
                      className="rounded-2xl border border-[#F0C954]/40 bg-gradient-to-br from-[#0E1E3A] to-[#081226] p-5 sm:p-6 shadow-[0_0_40px_-16px_rgba(240,201,84,0.35)]"
                    >
                      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="space-y-2 max-w-xl">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#F0C954]">
                            One-Time Account Activation Fee
                          </p>
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h2
                              id="activation-fee-heading"
                              className="font-mono text-3xl font-bold text-white tabular-nums"
                            >
                              {formatKES(activationFeeKes)}
                            </h2>
                            <span className="text-xs text-slate-300">
                              Unlocks Basic jobs &amp; member withdrawals
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-300">
                            Pay <strong className="font-mono text-[#F0C954]">{formatKES(activationFeeKes)}</strong> via M-Pesa to business number{' '}
                            <strong className="font-mono text-white">{businessNumber}</strong>, then tap Activate Account or contact WhatsApp support on{' '}
                            <strong className="font-mono text-[#25D366]">{whatsappNumber}</strong>.
                          </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:items-end shrink-0">
                          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-[#050B18] px-4 py-2.5 w-full sm:w-auto">
                            <div>
                              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                                Business Number
                              </p>
                              <p className="font-mono text-lg font-bold tracking-wider text-white">
                                {businessNumber}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void copyBusinessNumber()}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0C954]/40 bg-[#F0C954]/10 px-3 py-1.5 text-xs font-semibold text-[#F0C954] hover:bg-[#F0C954]/20 whitespace-nowrap"
                            >
                              {copiedBusinessNum ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => openActivationCheckout('basic')}
                              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-lg bg-[#F0C954] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] whitespace-nowrap"
                            >
                              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                              Activate Account ({formatKES(activationFeeKes)})
                            </button>
                            {activationWaUrl && (
                              <a
                                href={activationWaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1EBE5D] whitespace-nowrap"
                              >
                                <WhatsAppLogo className="h-3.5 w-3.5 shrink-0" />
                                WhatsApp {whatsappNumber}
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Available Jobs Directly Below Balance & Activation Fee */}
                  <section aria-labelledby="overview-jobs-heading" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 id="overview-jobs-heading" className="font-display text-lg font-bold text-white">
                          Available Jobs ({overviewJobs.length})
                        </h2>
                        <p className="text-xs text-slate-400">
                          {needsActivation
                            ? `Activate your account for ${formatKES(activationFeeKes)} to start submitting Basic jobs.`
                            : 'Select any unlocked job below to read instructions and submit your work.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('tasks')}
                        className="text-xs font-semibold text-[#38BDF8] hover:text-white"
                      >
                        Filter all jobs →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {overviewJobs.map((t) => {
                        const requiredPlan = resolveTaskRequiredPlan(t);
                        const locked = !canAccessTask(user.planTier, requiredPlan);
                        return (
                          <article
                            key={t.id}
                            className="pw-glass flex flex-col justify-between rounded-2xl p-5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-[#38BDF8]">
                                  {CATEGORY_LABELS[t.category]}
                                </span>
                                <span className="inline-flex items-center gap-1 font-medium text-[#F0C954]">
                                  {locked && <Lock className="h-3 w-3" aria-hidden="true" />}
                                  {getPlanLabel(requiredPlan)} · {DIFFICULTY_LABELS[t.difficulty]}
                                </span>
                              </div>
                              <h3 className="mt-2 font-display text-base font-bold text-white">
                                {t.title}
                              </h3>
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                                {t.shortDescription}
                              </p>
                            </div>

                            <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
                              <div className="flex items-baseline justify-between">
                                <span className="font-mono text-lg font-bold text-[#F0C954] tabular-nums">
                                  {formatKES(t.rewardKes)}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {t.estimatedMinutes} min · {t.remainingSlots} left
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  locked
                                    ? openActivationCheckout(requiredPlan)
                                    : onSelectTask(t)
                                }
                                className={`w-full rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                                  locked
                                    ? 'border border-[#F0C954]/50 bg-[#F0C954]/10 text-[#F0C954] hover:bg-[#F0C954]/20'
                                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                                }`}
                              >
                                {locked
                                  ? requiredPlan === 'basic'
                                    ? `Activate for ${formatKES(activationFeeKes)}`
                                    : `Upgrade to ${getPlanLabel(requiredPlan)}`
                                  : 'Start Job'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  {/* Earnings Chart — shown only once the member has real activity */}
                  {hasFinancialActivity && (
                    <div className="pw-glass rounded-2xl p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                        <div>
                          <h2 className="font-display text-base font-bold text-white">
                            Earnings &amp; Cash Flow Overview
                          </h2>
                          <p className="text-xs text-slate-400">
                            Daily (7D), weekly (30D), and monthly (90D) trends
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex rounded-lg bg-[#050B18] p-0.5 text-xs border border-white/10">
                            {(
                              [
                                { id: 'earnings', label: 'Earnings' },
                                { id: 'balance', label: 'Balance' },
                                { id: 'flow', label: 'In / Out' },
                              ] as const
                            ).map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setChartVariant(v.id)}
                                className={`rounded-md px-2.5 py-1 font-medium ${
                                  chartVariant === v.id
                                    ? 'bg-[#2563EB] text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {v.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex rounded-lg bg-[#050B18] p-0.5 font-mono text-xs border border-white/10">
                            {(['7D', '30D', '90D'] as const).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setChartRange(r)}
                                className={`rounded-md px-2.5 py-1 ${
                                  chartRange === r
                                    ? 'bg-[#F0C954] text-[#050B18] font-semibold'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4">
                        <ActivityChart
                          data={dynamicChartSeries}
                          variant={chartVariant}
                          height={240}
                          dark
                        />
                      </div>
                    </div>
                  )}

                  {/* Recent Transactions — shown when member has transactions */}
                  {transactions.length > 0 && (
                    <div className="pw-glass rounded-2xl p-5">
                      <div className="flex items-center justify-between border-b border-white/10 pb-3">
                        <h2 className="font-display text-base font-bold text-white">
                          Recent Activity
                        </h2>
                        <button
                          type="button"
                          onClick={() => setTab('wallet')}
                          className="text-xs font-medium text-[#38BDF8] hover:underline"
                        >
                          Open ledger
                        </button>
                      </div>
                      <ul className="divide-y divide-white/10">
                        {transactions.slice(0, 4).map((tx) => (
                          <li key={tx.reference} className="flex items-center justify-between gap-3 py-3 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-white capitalize">
                                {tx.type.replace('_', ' ')}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">
                                {tx.reference} · <span className={statusColor(tx.status)}>{statusText(tx.status)}</span>
                              </p>
                            </div>
                            <span
                              className={`font-mono font-semibold tabular-nums whitespace-nowrap ${
                                tx.type === 'withdrawal' ? 'text-slate-200' : 'text-[#F0C954]'
                              }`}
                            >
                              {tx.type === 'withdrawal' ? '-' : '+'}
                              {formatKES(tx.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              {tab === 'tasks' && (
                <div className="space-y-5">
                  <div className="relative max-w-md">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Filter tasks by keyword or category..."
                      aria-label="Filter available tasks"
                      className="w-full rounded-lg border border-slate-700 bg-[#0A1428] py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#38BDF8] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {visibleTasks.map((t) => {
                      const requiredPlan = resolveTaskRequiredPlan(t);
                      const locked = !canAccessTask(user.planTier, requiredPlan);
                      return (
                        <article key={t.id} className="pw-glass flex flex-col justify-between rounded-2xl p-5">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-[#38BDF8] font-medium">{CATEGORY_LABELS[t.category]}</span>
                              <span className="inline-flex items-center gap-1 font-medium text-[#F0C954]">
                                {locked && <Lock className="h-3 w-3" aria-hidden="true" />}
                                {getPlanLabel(requiredPlan)} · {DIFFICULTY_LABELS[t.difficulty]}
                              </span>
                            </div>
                            <h3 className="mt-2 font-display text-base font-bold text-white">{t.title}</h3>
                            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{t.shortDescription}</p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-white/10 space-y-3">
                            <div className="flex items-baseline justify-between">
                              <span className="font-mono text-lg font-bold text-[#F0C954] tabular-nums">
                                {formatKES(t.rewardKes)}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {t.estimatedMinutes} min · {t.remainingSlots} left
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => (locked ? setTab('plans') : onSelectTask(t))}
                              className={`w-full rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                                locked
                                  ? 'border border-[#F0C954]/50 bg-[#F0C954]/10 text-[#F0C954] hover:bg-[#F0C954]/20'
                                  : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                              }`}
                            >
                              {locked ? `Upgrade to ${getPlanLabel(requiredPlan)}` : 'Start Task'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'plans' && (
                <PlansPanel
                  authToken={authToken}
                  user={user}
                  platformSettings={platformSettings}
                  paystackMode={paystackMode}
                  initialSelectedPlan={preselectedPlan}
                  onActivated={(updatedUser, tx) => {
                    setUser(updatedUser);
                    onUserUpdated?.(updatedUser);
                    if (tx) {
                      setTransactions((prev) => [tx, ...prev]);
                    }
                    void fetchWallet();
                  }}
                  onNotify={onNotify}
                />
              )}

              {tab === 'submissions' && (
                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="border-b border-white/10 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-white">
                      My Task Submissions ({submissions.length})
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Task</th>
                          <th className="px-5 py-3 font-medium">Submitted</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium">Review Note</th>
                          <th className="px-5 py-3 font-medium text-right">Reward</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {submissions.map((s) => (
                          <tr key={s.id} className="hover:bg-white/[0.02]">
                            <td className="px-5 py-3.5 text-white font-medium">{s.taskTitle}</td>
                            <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">
                              {formatRelativeTime(s.submittedAt)}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap font-medium">
                              <span
                                className={
                                  s.status === 'approved'
                                    ? 'text-emerald-400'
                                    : s.status === 'rejected'
                                      ? 'text-red-400'
                                      : 'text-[#F0C954]'
                                }
                              >
                                {s.status === 'approved'
                                  ? 'Approved'
                                  : s.status === 'rejected'
                                    ? 'Rejected'
                                    : 'Pending Review'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-slate-400 max-w-xs truncate">
                              {s.reviewNote || 'In quality review queue'}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#F0C954] tabular-nums whitespace-nowrap">
                              {formatKES(s.rewardKes)}
                            </td>
                          </tr>
                        ))}
                        {submissions.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                              You have not submitted any tasks yet. Open the Task Marketplace to start earning.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'wallet' && (
                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search reference, phone, or status..."
                        aria-label="Search transactions"
                        className="w-full rounded-lg border border-slate-700 bg-[#050B18] py-2 pl-9 pr-3 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        aria-label="Filter transaction type"
                        className="rounded-lg border border-slate-700 bg-[#050B18] px-3 py-1.5 text-xs text-white"
                      >
                        <option value="all">All Types</option>
                        <option value="task_earning">Task Earnings</option>
                        <option value="referral_bonus">Referral Bonuses</option>
                        <option value="plan_activation">Plan Upgrades</option>
                        <option value="deposit">Deposits</option>
                        <option value="withdrawal">Withdrawals</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Export CSV
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/5 text-slate-400">
                        <tr>
                          <th className="px-5 py-3 font-medium">Reference</th>
                          <th className="px-5 py-3 font-medium">Type</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                          <th className="px-5 py-3 font-medium">Mode</th>
                          <th className="px-5 py-3 font-medium">Date</th>
                          <th className="px-5 py-3 font-medium text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {filteredTransactions.map((tx) => (
                          <tr key={tx.reference} className="hover:bg-white/[0.02]">
                            <td className="px-5 py-3.5 font-mono text-white whitespace-nowrap">
                              {tx.reference}
                            </td>
                            <td className="px-5 py-3.5 capitalize text-slate-300 whitespace-nowrap">
                              {tx.type.replace('_', ' ')}
                            </td>
                            <td className={`px-5 py-3.5 font-medium whitespace-nowrap ${statusColor(tx.status)}`}>
                              {statusText(tx.status)}
                            </td>
                            <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">
                              {tx.environment === 'live' ? 'Live Verified' : 'Verified'}
                            </td>
                            <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">
                              {formatRelativeTime(tx.createdAt)}
                            </td>
                            <td
                              className={`px-5 py-3.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                                tx.type === 'withdrawal' ? 'text-slate-200' : 'text-[#F0C954]'
                              }`}
                            >
                              {tx.type === 'withdrawal' ? '-' : '+'}
                              {formatKES(tx.amount)}
                              {tx.fee > 0 && (
                                <span className="block text-[10px] font-normal text-slate-500">
                                  Fee {formatKES(tx.fee)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredTransactions.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                              No transactions yet. Activate your account ({formatKES(activationFeeKes)}) to start completing paid jobs.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'deposit' && (
                <div className="mx-auto max-w-2xl">
                  <PochiPaymentCard
                    authToken={authToken}
                    pochiNumber={platformSettings?.pochiLaBiasharaNumber}
                    whatsappNumber={platformSettings?.whatsappNumber}
                    defaultAmount={250}
                    defaultPhone={user.phone}
                    defaultName={user.fullName}
                    onRecorded={(ref) => {
                      void fetchWallet();
                      onNotify(
                        `Payment notice ${ref} recorded. Contact WhatsApp support for verification.`,
                        'info'
                      );
                    }}
                  />
                </div>
              )}

              {tab === 'withdraw' && (
                <div className="mx-auto max-w-2xl">
                  <WithdrawalForm
                    authToken={authToken}
                    user={user}
                    platformSettings={platformSettings}
                    onSuccess={(updatedUser, tx) => {
                      setUser(updatedUser);
                      setTransactions((prev) => [tx, ...prev]);
                      void fetchWallet();
                      onNotify(`Withdrawal ${tx.reference} queued as Processing.`, 'info');
                    }}
                  />
                </div>
              )}

              {tab === 'referrals' && (
                <div className="space-y-6">
                  <div className="pw-glass rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg font-bold text-white">
                          Your Referral Programme
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                          Earn{' '}
                          <strong className="text-[#F0C954]">
                            {formatKES(platformSettings?.referralRewardKes ?? 150)}
                          </strong>{' '}
                          only after an invited user completes account verification and earns approval on their first eligible task.
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#38BDF8]">
                        Code: {user.referralCode}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        readOnly
                        value={referralUrl}
                        aria-label="Your unique referral link"
                        className="flex-1 rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2.5 font-mono text-xs text-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => void copyReferralLink()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F0C954] px-4 py-2.5 text-xs font-bold text-[#050B18] hover:bg-[#e5be48] whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {copiedRef ? 'Copied!' : 'Copy Link'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10 sm:grid-cols-4">
                      <div>
                        <p className="text-[11px] text-slate-400">Invited Users</p>
                        <p className="mt-1 font-mono text-xl font-bold text-white">{refSummary.invitedCount}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Verified Referrals</p>
                        <p className="mt-1 font-mono text-xl font-bold text-[#38BDF8]">{refSummary.verifiedCount}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Eligible Pending</p>
                        <p className="mt-1 font-mono text-xl font-bold text-[#F0C954]">{formatKES(refSummary.pendingRewardKes)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Credited Rewards</p>
                        <p className="mt-1 font-mono text-xl font-bold text-emerald-400">{formatKES(refSummary.creditedRewardKes)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="pw-glass rounded-2xl overflow-hidden">
                    <div className="border-b border-white/10 px-5 py-4">
                      <h3 className="font-display text-sm font-bold text-white">Referral History</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white/5 text-slate-400">
                          <tr>
                            <th className="px-5 py-3 font-medium">Invited Member</th>
                            <th className="px-5 py-3 font-medium">Country</th>
                            <th className="px-5 py-3 font-medium">Status</th>
                            <th className="px-5 py-3 font-medium text-right">Reward</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {referrals.map((r) => (
                            <tr key={r.id}>
                              <td className="px-5 py-3.5 text-white font-medium">{r.referredUserName}</td>
                              <td className="px-5 py-3.5 text-slate-400">{r.referredCountry}</td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={
                                    r.status === 'credited'
                                      ? 'text-emerald-400'
                                      : r.status === 'eligible'
                                        ? 'text-[#38BDF8]'
                                        : 'text-slate-400'
                                  }
                                >
                                  {r.status === 'credited'
                                    ? 'Credited'
                                    : r.status === 'eligible'
                                      ? 'Eligible (awaiting first task)'
                                      : 'Pending verification'}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right font-mono text-[#F0C954] tabular-nums">
                                {formatKES(r.rewardKes)}
                              </td>
                            </tr>
                          ))}
                          {referrals.length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                                Share your referral link to invite friends and track verification status here.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'notifications' && (
                <div className="pw-glass rounded-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <h2 className="font-display text-base font-bold text-white">Notification Center</h2>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="text-xs font-medium text-[#38BDF8] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <ul className="divide-y divide-white/10">
                    {notifications.map((n) => (
                      <li key={n.id} className={`px-5 py-4 ${n.read ? '' : 'bg-[#2563EB]/10'}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {n.title}
                              {!n.read && (
                                <span className="ml-2 text-[11px] font-medium text-[#F0C954]">· New</span>
                              )}
                            </p>
                            <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                          </div>
                          <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === 'profile' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleSaveProfile}
                    className="pw-glass rounded-2xl p-6 space-y-4 lg:col-span-6"
                  >
                    <h2 className="font-display text-base font-bold text-white">Profile &amp; Privacy</h2>
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300">
                        Full Name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-300">
                          Phone Number
                        </label>
                        <input
                          id="prof-phone"
                          type="tel"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 font-mono text-sm text-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="prof-country" className="block text-xs font-medium text-slate-300">
                          Country
                        </label>
                        <select
                          id="prof-country"
                          value={profileCountry}
                          onChange={(e) => setProfileCountry(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white"
                        >
                          {AFRICAN_COUNTRIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="prof-county" className="block text-xs font-medium text-slate-300">
                        Region / County
                      </label>
                      <select
                        id="prof-county"
                        value={profileCounty}
                        onChange={(e) => setProfileCounty(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-3 py-2 text-sm text-white"
                      >
                        {KENYAN_COUNTIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={publicFeedConsent}
                        onChange={(e) => setPublicFeedConsent(e.target.checked)}
                        className="mt-0.5 rounded border-slate-600 bg-[#050B18]"
                      />
                      <span>
                        Opt in to show masked activity (first name initial + masked phone) in the public payout feed.
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                    >
                      {savingProfile && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      Save Changes
                    </button>
                  </form>

                  <div className="pw-glass rounded-2xl p-6 space-y-4 lg:col-span-6">
                    <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#F0C954]" aria-hidden="true" />
                      Production Integration Pathway
                    </h2>
                    <div className="space-y-1.5 text-xs text-slate-300">
                      <p>
                        <strong className="text-white">Payment Mode:</strong>{' '}
                        {paystackMode === 'live'
                          ? 'Live key active'
                          : 'Manual verification via WhatsApp'}
                      </p>
                      <p>
                        <strong className="text-white">Supabase Database:</strong>{' '}
                        {supabaseStatus.configured ? 'Configured' : 'Optional cloud DB blueprint below'}
                      </p>
                    </div>
                    <pre className="max-h-56 overflow-auto rounded-xl bg-[#050B18] border border-white/10 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
                      {SUPABASE_SCHEMA_SQL}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
