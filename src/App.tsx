import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import type {
  NotificationSettings,
  NotificationTemplate,
  PlatformSettings,
  PublicOverview,
  TaskCategory,
  TaskItem,
  TrustPageSlug,
  UserProfile,
} from './types/pesawave';
import { INITIAL_DEMO_NOTIFICATIONS } from './data/demoData';
import { LandingPage } from './components/LandingPage';
import { SearchResultsPage } from './components/SearchResultsPage';
import { TrustPages } from './components/TrustPages';
import { AuthModal } from './components/AuthModal';
import { TaskDetailModal } from './components/TaskDetailModal';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { DemoActivityToast } from './components/DemoActivityToast';
import { WhatsAppSupportButton } from './components/WhatsAppSupportButton';

type ViewMode = 'landing' | 'search' | 'trust' | 'dashboard' | 'admin';

interface BannerToast {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

const DEFAULT_SETTINGS: PlatformSettings = {
  activationFeeEnabled: true,
  activationFeeKes: 250,
  basicPlanPriceKes: 250,
  proPlanPriceKes: 1500,
  elitePlanPriceKes: 3500,
  referralRewardKes: 150,
  minWithdrawalKes: 50,
  pochiLaBiasharaNumber: '0186482375',
  whatsappNumber: '0769014233',
  supportEmail: 'support@pesawave.co.ke',
  publicFeedEnabled: true,
  mpesaFeeLabel: 'Standard M-Pesa tier (KSh 0 under KSh 101)',
  bankTransferFeeKes: 45,
  airtelFeeKes: 15,
};

export default function App() {
  const [view, setView] = useState<ViewMode>('landing');
  const [trustSlug, setTrustSlug] = useState<TrustPageSlug>('about');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState<TaskCategory | 'all'>('all');

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [dashboardTargetTab, setDashboardTargetTab] = useState<'overview' | 'plans'>('overview');

  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [templates, setTemplates] = useState<NotificationTemplate[]>(INITIAL_DEMO_NOTIFICATIONS);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    enabled: true,
    minIntervalSec: 6,
    maxIntervalSec: 13,
  });
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  const [banner, setBanner] = useState<BannerToast | null>(null);

  const showToast = useCallback(
    (message: string, kind: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now();
      setBanner({ id, message, kind });
      window.setTimeout(() => {
        setBanner((prev) => (prev?.id === id ? null : prev));
      }, 3800);
    },
    []
  );

  const loadPublicData = useCallback(async () => {
    try {
      const [ovRes, tskRes] = await Promise.all([
        fetch('/api/public/overview'),
        fetch('/api/tasks?includeFull=1'),
      ]);
      if (ovRes.ok) {
        const data = (await ovRes.json()) as PublicOverview;
        setOverview(data);
        if (data.templates?.length) setTemplates(data.templates);
        if (data.notificationSettings) setNotificationSettings(data.notificationSettings);
        if (data.platformSettings) setPlatformSettings(data.platformSettings);
      }
      if (tskRes.ok) {
        const taskData = (await tskRes.json()) as { tasks: TaskItem[] };
        setTasks(taskData.tasks ?? []);
      }
    } catch {
      // Fallback safely
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const handleAuthSuccess = (token: string, user: UserProfile) => {
    setAuthToken(token);
    setCurrentUser(user);
    setAuthModalMode(null);
    if (!selectedTask) {
      setView('dashboard');
    }
    showToast(`Welcome back, ${user.fullName.split(' ')[0]}.`, 'success');
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setCurrentUser(null);
    setView('landing');
    showToast('Signed out securely.', 'info');
  };

  const handleOpenSearch = (query = '', category: TaskCategory | 'all' = 'all') => {
    setSearchQuery(query);
    setSearchCategory(category);
    setView('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTrust = (slug: TrustPageSlug) => {
    setTrustSlug(slug);
    setView('trust');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNotificationsUpdated = useCallback(
    (nextTemplates: NotificationTemplate[], nextSettings: NotificationSettings) => {
      setTemplates(nextTemplates);
      setNotificationSettings(nextSettings);
    },
    []
  );

  return (
    <>
      {view === 'landing' && (
        <LandingPage
          overview={overview}
          tasks={tasks}
          currentUser={currentUser}
          platformSettings={platformSettings}
          whatsappNumber={platformSettings.whatsappNumber}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
          onOpenDashboard={() => {
            setDashboardTargetTab('overview');
            setDashboardRefresh((n) => n + 1);
            setView('dashboard');
          }}
          onOpenPlans={() => {
            if (currentUser) {
              setDashboardTargetTab('plans');
              setDashboardRefresh((n) => n + 1);
              setView('dashboard');
            } else {
              setAuthModalMode('register');
            }
          }}
          onOpenAdmin={() => setView('admin')}
          onOpenSearch={handleOpenSearch}
          onSelectTask={(task) => setSelectedTask(task)}
          onOpenTrustPage={handleOpenTrust}
        />
      )}

      {view === 'search' && (
        <SearchResultsPage
          tasks={tasks}
          currentUser={currentUser}
          initialQuery={searchQuery}
          initialCategory={searchCategory}
          onBack={() => {
            setView('landing');
            void loadPublicData();
          }}
          onOpenDashboard={() => {
            setDashboardRefresh((n) => n + 1);
            setView('dashboard');
          }}
          onSelectTask={(task) => setSelectedTask(task)}
        />
      )}

      {view === 'trust' && (
        <TrustPages
          activeSlug={trustSlug}
          platformSettings={platformSettings}
          onChangeSlug={setTrustSlug}
          onBack={() => setView('landing')}
          onOpenAuth={(mode) => setAuthModalMode(mode)}
        />
      )}

      {view === 'dashboard' && authToken && currentUser && (
        <UserDashboard
          authToken={authToken}
          initialUser={currentUser}
          tasks={tasks}
          initialTab={dashboardTargetTab}
          onUserUpdated={(updated) => setCurrentUser(updated)}
          onSelectTask={(task) => setSelectedTask(task)}
          onLogout={() => void handleLogout()}
          onNotify={showToast}
          refreshSignal={dashboardRefresh}
        />
      )}

      {view === 'admin' && (
        <AdminDashboard
          onBack={() => {
            setView('landing');
            void loadPublicData();
          }}
          onNotificationsUpdated={handleNotificationsUpdated}
          onTasksChanged={() => void loadPublicData()}
          onSettingsChanged={(next) => setPlatformSettings(next)}
          onNotify={showToast}
        />
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          authToken={authToken}
          currentUser={currentUser}
          platformSettings={platformSettings}
          onClose={() => setSelectedTask(null)}
          onRequireAuth={() => setAuthModalMode('login')}
          onUpgradePlan={() => {
            setSelectedTask(null);
            setDashboardTargetTab('plans');
            setDashboardRefresh((n) => n + 1);
            setView('dashboard');
          }}
          onSubmitted={(_sub, updatedTask, updatedUser) => {
            setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
            setCurrentUser(updatedUser);
            setSelectedTask(null);
            setDashboardTargetTab('overview');
            setDashboardRefresh((n) => n + 1);
            setView('dashboard');
            showToast('Task submitted for quality review. Pending earnings updated.', 'success');
          }}
        />
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          platformSettings={platformSettings}
          onClose={() => setAuthModalMode(null)}
          onSuccess={handleAuthSuccess}
          onOpenAdmin={() => setView('admin')}
        />
      )}

      {view === 'landing' && (
        <DemoActivityToast templates={templates} settings={notificationSettings} />
      )}

      {view !== 'admin' && (
        <WhatsAppSupportButton
          whatsappNumber={platformSettings.whatsappNumber}
          onOpenSupport={() => handleOpenTrust('support')}
        />
      )}

      {banner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-slate-700 bg-[#0A1428] px-4 py-3 text-xs font-medium text-white shadow-2xl pw-toast-enter"
        >
          {banner.kind === 'success' && (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          {banner.kind === 'error' && (
            <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
          )}
          {banner.kind === 'info' && (
            <Info className="h-4 w-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
          )}
          <span>{banner.message}</span>
        </div>
      )}
    </>
  );
}
