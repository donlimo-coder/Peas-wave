import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Menu,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  PlatformSettings,
  PublicOverview,
  TaskCategory,
  TaskItem,
  TrustPageSlug,
  UserProfile,
} from '../types/pesawave';
import {
  AI_WORKSPACE_IMAGE,
  HERO_WAVE_IMAGE,
  MOBILE_EARNING_IMAGE,
  PHONE_SHOWCASE_IMAGE,
  WAYS_TO_EARN_CATEGORIES,
} from '../data/demoData';
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from '../utils/tasks';
import { canAccessTask, getDefaultPlans, getPlanLabel, resolveTaskRequiredPlan } from '../utils/plans';
import {
  DEFAULT_POCHI_NUMBER,
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  formatKES,
  formatRelativeTime,
} from '../utils/fintech';
import { BrandLogo } from './BrandLogo';
import { LiveClock } from './LiveClock';
import { PochiPaymentCard } from './PochiPaymentCard';
import { WhatsAppLogo } from './WhatsAppSupportButton';

interface LandingPageProps {
  overview: PublicOverview | null;
  tasks: TaskItem[];
  currentUser?: UserProfile | null;
  platformSettings?: PlatformSettings;
  whatsappNumber?: string;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenDashboard?: () => void;
  onOpenPlans?: () => void;
  onOpenAdmin: () => void;
  onOpenSearch: (query?: string, category?: TaskCategory | 'all') => void;
  onSelectTask: (task: TaskItem) => void;
  onOpenTrustPage: (slug: TrustPageSlug) => void;
}

function useAnimatedCounter(target: number, durationMs = 800): number {
  const [val, setVal] = useState(target);

  useEffect(() => {
    if (target <= 0) {
      setVal(0);
      return;
    }
    let frameId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - start) / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs]);

  return val;
}

export function LandingPage({
  overview,
  tasks,
  currentUser,
  platformSettings,
  whatsappNumber = '',
  onOpenAuth,
  onOpenDashboard,
  onOpenPlans,
  onOpenAdmin,
  onOpenSearch,
  onSelectTask,
  onOpenTrustPage,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroSearch, setHeroSearch] = useState('');
  const activePochiNumber =
    platformSettings?.pochiLaBiasharaNumber ||
    overview?.platformSettings?.pochiLaBiasharaNumber ||
    DEFAULT_POCHI_NUMBER;
  const activeWhatsAppNumber =
    whatsappNumber ||
    platformSettings?.whatsappNumber ||
    overview?.platformSettings?.whatsappNumber ||
    DEFAULT_WHATSAPP_NUMBER;
  const footerWaHref =
    buildWhatsAppUrl(
      activeWhatsAppNumber,
      'Hello PESAWAVE Support, I need assistance with my account or payment.'
    ) ?? '#';
  const membershipPlans = getDefaultPlans(platformSettings ?? overview?.platformSettings);

  const membersActual = useAnimatedCounter(overview?.registeredMembersActual ?? 5);
  const tasksDoneActual = useAnimatedCounter(overview?.tasksCompletedActual ?? 49);
  const payoutsActual = useAnimatedCounter(overview?.totalVerifiedPayoutsActual ?? 4100);
  const countriesActual = useAnimatedCounter(overview?.countriesSupported ?? 8);

  const featuredTasks = tasks.slice(0, 6);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenSearch(heroSearch.trim(), 'all');
  };

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050B18]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <BrandLogo tone="light" />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#ways-to-earn"
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              Ways to Earn
            </a>
            <a
              href="#plans"
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              Plans
            </a>
            <button
              type="button"
              onClick={() => onOpenSearch('', 'all')}
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              Search Tasks
            </button>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => onOpenTrustPage('about')}
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => onOpenTrustPage('support')}
              className="transition-colors hover:text-white hover:underline underline-offset-8 whitespace-nowrap shrink-0"
            >
              Support
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {currentUser && onOpenDashboard ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#F0C954] px-4 py-2 text-xs font-bold text-[#050B18] transition-colors hover:bg-[#e5be48] whitespace-nowrap shrink-0"
              >
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="hidden sm:inline-flex text-xs font-semibold text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0 px-2 py-2"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="hidden sm:inline-flex items-center rounded-lg bg-[#F0C954] px-4 py-2 text-xs font-bold text-[#050B18] transition-colors hover:bg-[#e5be48] whitespace-nowrap shrink-0"
                >
                  Open Account
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/15 p-2 text-white hover:bg-white/5"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-white/10 bg-[#0A1428] px-4 py-4 space-y-2"
          >
            <a
              href="#ways-to-earn"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              Ways to Earn
            </a>
            <a
              href="#plans"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              Membership Plans
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSearch('', 'all');
              }}
              className="block w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              Search Tasks
            </button>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTrustPage('about');
              }}
              className="block w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTrustPage('support');
              }}
              className="block w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              Support
            </button>
            <div className="pt-2 flex flex-col gap-2 border-t border-white/10">
              {currentUser && onOpenDashboard ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDashboard();
                  }}
                  className="w-full rounded-lg bg-[#F0C954] px-4 py-2.5 text-sm font-bold text-[#050B18]"
                >
                  Go to Dashboard ({currentUser.fullName.split(' ')[0]})
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('register');
                    }}
                    className="w-full rounded-lg bg-[#F0C954] px-4 py-2.5 text-sm font-bold text-[#050B18]"
                  >
                    Open Your Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('login');
                    }}
                    className="w-full rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Login
                  </button>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero Section with Digital Wave Backdrop */}
        <section className="relative overflow-hidden border-b border-white/10">
          <img
            src={HERO_WAVE_IMAGE}
            alt="Deep navy digital wave background representing AI data streams"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050B18]/95 via-[#050B18]/78 to-[#050B18]/50" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050B18] via-transparent to-[#050B18]/40" />

          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8 lg:py-28">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-xs font-medium tracking-wide text-[#F0C954]">
                  Your Digital Work. Your Money. Your Wave. · Kenya &amp; Africa
                </p>
                <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.35rem,4.5vw,3.9rem)] font-extrabold leading-[1.06] tracking-tight text-white [text-wrap:balance]">
                  Get paid for the work that trains the internet.
                </h1>
                <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-slate-300">
                  Discover digital opportunities, complete verified micro-tasks and earn directly through your preferred payment method.
                </p>

                {/* Global Task Search Bar */}
                <form onSubmit={handleHeroSearch} className="mt-7 relative max-w-xl">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search AI tasks, surveys, testing..."
                    aria-label="Global task search"
                    className="w-full rounded-xl border border-slate-600/60 bg-[#0A1428]/90 py-3.5 pl-11 pr-28 text-sm text-white placeholder:text-slate-400 backdrop-blur-md focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                  />
                  <button
                    type="submit"
                    className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                  >
                    Search
                  </button>
                </form>

                {/* Prominent CTA Buttons */}
                <div className="mt-7 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#F0C954] px-6 py-3 text-sm font-bold text-[#050B18] transition-colors hover:bg-[#e5be48] whitespace-nowrap"
                  >
                    Open Your Account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSearch('', 'all')}
                    className="inline-flex items-center rounded-lg border border-white/25 bg-white/[0.06] px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/[0.12] whitespace-nowrap"
                  >
                    Explore Opportunities
                  </button>
                </div>

                <p className="mt-5 text-xs text-slate-400">
                  Statistics reflect active platform records.
                </p>
              </div>

              {/* Right Focal Editorial Visual */}
              <div className="lg:col-span-5">
                <div className="pw-glass overflow-hidden rounded-2xl">
                  <div className="relative h-56 sm:h-64 overflow-hidden">
                    <img
                      src={AI_WORKSPACE_IMAGE}
                      alt="Kenyan data specialist evaluating AI responses inside a modern Nairobi studio"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A1428] via-[#0A1428]/25 to-transparent" />
                  </div>
                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-medium text-[#38BDF8]">
                          Live Activity Feed
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-white">
                          Recent Approved Rewards
                        </p>
                      </div>
                      <LiveClock tone="light" />
                    </div>
                    <ul className="divide-y divide-white/10 text-xs">
                      {(overview?.recentDemoFeed ?? []).slice(0, 3).map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-200">{item.label}</p>
                            <p className="text-[11px] text-slate-400">
                              {item.maskedPhone ? `${item.maskedPhone} · ` : ''}
                              {formatRelativeTime(item.createdAt)}
                            </p>
                          </div>
                          <span className="font-mono font-semibold text-[#F0C954] tabular-nums whitespace-nowrap shrink-0">
                            {formatKES(item.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Platform Statistics (backed by actual server records) */}
            <div className="mt-14 grid grid-cols-2 gap-6 border-t border-white/10 pt-8 lg:grid-cols-4">
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {membersActual.toLocaleString('en-KE')}
                </p>
                <p className="mt-1 text-xs text-slate-400">Registered members</p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {tasksDoneActual.toLocaleString('en-KE')}
                </p>
                <p className="mt-1 text-xs text-slate-400">Tasks completed</p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F0C954] tabular-nums">
                  {formatKES(payoutsActual)}
                </p>
                <p className="mt-1 text-xs text-slate-400">Recorded payouts &amp; rewards</p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-bold text-[#38BDF8] tabular-nums">
                  {countriesActual}
                </p>
                <p className="mt-1 text-xs text-slate-400">African countries supported</p>
              </div>
            </div>
          </div>
        </section>

        {/* Ways to Earn — 8 Micro-Task Categories */}
        <section id="ways-to-earn" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#38BDF8]">Ways to Earn</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Eight legitimate paths to digital income
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenSearch('', 'all')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F0C954] hover:underline whitespace-nowrap"
            >
              Browse all funded tasks
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WAYS_TO_EARN_CATEGORIES.map((cat, idx) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onOpenSearch('', cat.id)}
                className="pw-glass group flex flex-col justify-between rounded-2xl p-5 text-left transition-colors hover:border-[#38BDF8]/45"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>0{idx + 1}.</span>
                    <span className="text-[#F0C954]">{cat.typicalReward}</span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white group-hover:text-[#38BDF8] transition-colors">
                    {cat.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {cat.description}
                  </p>
                </div>
                <p className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{cat.typicalTime}</span>
                  <span className="text-[#38BDF8] font-medium">Explore →</span>
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Featured Funded Tasks Preview */}
        <section className="border-y border-white/10 bg-[#0A1428]/55">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#F0C954]">Open Marketplace</p>
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Current tasks ready to start
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenSearch('', 'all')}
                className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/5 whitespace-nowrap"
              >
                View Full Search Engine
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featuredTasks.map((task) => {
                const requiredPlan = resolveTaskRequiredPlan(task);
                const locked = Boolean(currentUser && !canAccessTask(currentUser.planTier, requiredPlan));
                return (
                  <article
                    key={task.id}
                    className="pw-glass flex flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[#F0C954]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#38BDF8] font-medium">
                          {CATEGORY_LABELS[task.category]}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[#F0C954]">
                          {locked && <Lock className="h-3 w-3" aria-hidden="true" />}
                          {getPlanLabel(requiredPlan)} · {DIFFICULTY_LABELS[task.difficulty]}
                        </span>
                      </div>
                      <h3 className="mt-2.5 font-display text-lg font-bold text-white leading-snug">
                        {task.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300 line-clamp-3">
                        {task.shortDescription}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-white/10 space-y-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono text-xl font-bold text-[#F0C954] tabular-nums">
                          {formatKES(task.rewardKes)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 tabular-nums">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {task.estimatedMinutes} min · {task.remainingSlots} slots left
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                      >
                        {locked ? `View Task (${getPlanLabel(requiredPlan)} Plan)` : 'Start Task'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Membership Access Plans */}
        <section id="plans" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#F0C954]">Membership Access Tiers</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Start with Basic, unlock higher-paying work as you grow
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Browsing tasks is free. Activate Basic to access starter assignments, or upgrade to Pro and Elite for specialist evaluations. If you upgrade later, you only pay the price difference.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {membershipPlans.map((plan) => (
              <article
                key={plan.id}
                className={`pw-glass flex flex-col justify-between rounded-2xl p-6 ${
                  plan.id === 'pro'
                    ? 'border-[#F0C954]/50 shadow-[0_0_32px_-12px_rgba(240,201,84,0.3)]'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-white">{plan.name} Plan</h3>
                    {plan.badge && (
                      <span className="text-xs font-semibold text-[#F0C954]">{plan.badge}</span>
                    )}
                  </div>
                  <p className="mt-4 font-mono text-3xl font-bold text-white tabular-nums">
                    {formatKES(plan.priceKes)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">One-time access unlock · Upgrade credit included</p>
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

                <button
                  type="button"
                  onClick={() => (onOpenPlans ? onOpenPlans() : onOpenAuth('register'))}
                  className={`mt-6 w-full rounded-lg px-4 py-2.5 text-xs font-bold transition-colors ${
                    plan.id === 'pro'
                      ? 'bg-[#F0C954] text-[#050B18] hover:bg-[#e5be48]'
                      : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                  }`}
                >
                  {currentUser ? `Manage / Upgrade to ${plan.name}` : `Get Started with ${plan.name}`}
                </button>
              </article>
            ))}
          </div>

          <p className="mt-5 text-[11px] leading-relaxed text-slate-400">
            Transparent disclosure: Access fees unlock task queues corresponding to each tier and do not guarantee task approvals or fixed income. All payouts remain tied to quality-checked submissions.
          </p>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A1428] lg:col-span-5 min-h-[280px]">
              <img
                src={MOBILE_EARNING_IMAGE}
                alt="Kenyan professional checking map assignments on smartphone in Nairobi"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            </div>

            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-medium text-[#38BDF8]">How It Works</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Transparent digital work, tracked from submission to payout
              </h2>
              <ol className="mt-8 divide-y divide-white/10 border-y border-white/10">
                {[
                  {
                    num: '01.',
                    title: 'Open your verified member account',
                    desc: 'Register with your full name, phone number, email and country. Optional activation fees are clearly disclosed beforehand when enabled.',
                  },
                  {
                    num: '02.',
                    title: 'Pick funded tasks & submit real evidence',
                    desc: 'Review exact KES payouts, estimated duration, and quality instructions upfront. Submit work directly into the review queue.',
                  },
                  {
                    num: '03.',
                    title: 'Withdraw via M-Pesa, bank or mobile money',
                    desc: 'Once approved, earnings credit securely to your server ledger. Every withdrawal shows upfront fees and live Pending → Processing → Successful status.',
                  },
                ].map((step) => (
                  <li key={step.num} className="grid grid-cols-[44px_1fr] gap-3 py-5">
                    <span className="font-mono text-sm font-semibold text-[#F0C954] pt-0.5">
                      {step.num}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-white">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-300">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Payment Section */}
        <section id="mpesa" className="border-y border-white/10 bg-[#0A1428]/60">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-6 lg:col-span-6">
                <div>
                  <p className="text-xs font-medium text-[#F0C954]">
                    Official Payment Channel · Kenya
                  </p>
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                    Make a Payment
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300 max-w-lg">
                    Use business number{' '}
                    <span className="font-mono font-bold text-[#F0C954]">{activePochiNumber}</span>{' '}
                    for plan activation or wallet deposits, then contact WhatsApp support on{' '}
                    <span className="font-mono font-bold text-[#25D366]">{activeWhatsAppNumber}</span>.
                  </p>
                </div>

                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#050B18] min-h-[240px]">
                  <img
                    src={PHONE_SHOWCASE_IMAGE}
                    alt="Smartphone displaying sleek mobile payment experience"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050B18]/90 via-[#050B18]/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-5 text-xs text-slate-200">
                    <ShieldCheck className="h-4 w-4 text-[#F0C954] shrink-0" aria-hidden="true" />
                    <span>
                      Never share your M-Pesa PIN. Payments remain Pending until verified by our team.
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-6">
                <PochiPaymentCard
                  pochiNumber={activePochiNumber}
                  whatsappNumber={activeWhatsAppNumber}
                  defaultAmount={250}
                  compact
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Comprehensive Footer with Trust & Transparency Links */}
      <footer className="bg-[#050B18] border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo tone="light" />
              <p className="text-xs leading-relaxed text-slate-400">
                Your Digital Work. Your Money. Your Wave. Transparent African digital earning marketplace built for Kenya and expanding across Africa.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white">Marketplace</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li>
                  <button type="button" onClick={() => onOpenSearch('', 'ai_training')} className="hover:text-white">
                    AI Training
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenSearch('', 'website_testing')} className="hover:text-white">
                    Website Testing
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenSearch('', 'map_reviews')} className="hover:text-white">
                    Map Reviews
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenSearch('', 'data_annotation')} className="hover:text-white">
                    Data Annotation
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white">Trust &amp; Transparency</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('about')} className="hover:text-white">
                    About PESAWAVE
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('how-it-works')} className="hover:text-white">
                    How It Works
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('payments')} className="hover:text-white">
                    Payment Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('withdrawals')} className="hover:text-white">
                    Withdrawal Policy
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-white">Legal &amp; Support</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('terms')} className="hover:text-white">
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('privacy')} className="hover:text-white">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('faq')} className="hover:text-white">
                    Frequently Asked Questions
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onOpenTrustPage('support')} className="hover:text-white">
                    Contact Support
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom WhatsApp Support Feature */}
          <div className="mt-10 flex flex-col gap-4 rounded-2xl border border-[#25D366]/30 bg-[#0A1428] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_6px_18px_rgba(37,211,102,0.35)]">
                <WhatsAppLogo className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Need help? Chat with PESAWAVE on WhatsApp
                </h3>
                <p className="text-xs text-slate-400">
                  Direct WhatsApp Support Desk:{' '}
                  <span className="font-mono font-semibold text-[#25D366]">{activeWhatsAppNumber}</span>
                </p>
              </div>
            </div>
            <a
              href={footerWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1EBE5D]"
            >
              <WhatsAppLogo className="h-4 w-4" />
              Chat on WhatsApp ({activeWhatsAppNumber})
            </a>
          </div>

          <div className="mt-8 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} PESAWAVE · All rights reserved</span>
            <div className="flex flex-wrap items-center gap-5">
              <LiveClock tone="light" />
              <button
                type="button"
                onClick={onOpenAdmin}
                className="font-medium text-slate-400 transition-colors hover:text-[#F0C954]"
              >
                Admin Portal
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
