export type TransactionEnvironment = 'demo' | 'live';
export type PlanTier = 'free' | 'basic' | 'pro' | 'elite';
export type PaidPlanTier = Exclude<PlanTier, 'free'>;
export type TransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'task_earning'
  | 'referral_bonus'
  | 'activation_fee'
  | 'plan_activation';
export type TransactionStatus = 'pending' | 'processing' | 'pay_offline' | 'completed' | 'failed';
export type PaymentMethod =
  | 'mpesa_stk'
  | 'pochi_la_biashara'
  | 'mpesa_withdrawal'
  | 'bank_transfer'
  | 'airtel_money'
  | 'task_payout'
  | 'referral_credit'
  | 'demo_credit'
  | 'wallet_plan';
export type AccountStatus = 'active' | 'suspended';

export type TaskCategory =
  | 'ai_training'
  | 'map_reviews'
  | 'website_testing'
  | 'surveys'
  | 'app_testing'
  | 'product_reviews'
  | 'data_annotation'
  | 'online_research';

export type TaskDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type SubmissionStatus = 'pending_review' | 'approved' | 'rejected';
export type WithdrawalMethod = 'mpesa' | 'bank_transfer' | 'airtel_money';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  county: string;
  country: string;
  status: AccountStatus;
  verified: boolean;
  activationFeePaid: boolean;
  planTier: PlanTier;
  planActivatedAt?: string;
  publicFeedConsent: boolean;
  referralCode: string;
  referredBy?: string;
  createdAt: string;
  balance: number;
  pendingEarnings: number;
  totalEarnings: number;
  totalDeposits: number;
  totalWithdrawals: number;
  referralEarnings: number;
  completedTasks: number;
  avatarUrl?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  shortDescription: string;
  instructions: string[];
  requirements: string[];
  rewardKes: number;
  estimatedMinutes: number;
  difficulty: TaskDifficulty;
  requiredPlan?: PaidPlanTier;
  totalSlots: number;
  remainingSlots: number;
  sponsorLabel: string;
  fundingStatus: 'funded_demo' | 'funded_live';
  evidencePrompt: string;
  popularity: number;
  published: boolean;
  createdAt: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  category: TaskCategory;
  userId: string;
  userName: string;
  rewardKes: number;
  evidenceText: string;
  evidenceUrl?: string;
  status: SubmissionStatus;
  reviewNote?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ReferralRecord {
  id: string;
  referrerUserId: string;
  referredUserId: string;
  referredUserName: string;
  referredCountry: string;
  status: 'pending_verification' | 'eligible' | 'credited';
  rewardKes: number;
  createdAt: string;
  creditedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  targetType: 'user' | 'task' | 'submission' | 'withdrawal' | 'settings' | 'referral' | 'plan';
  targetId: string;
  amountKes?: number;
  summary: string;
  createdAt: string;
}

export interface PlatformSettings {
  activationFeeEnabled: boolean;
  activationFeeKes: number;
  basicPlanPriceKes: number;
  proPlanPriceKes: number;
  elitePlanPriceKes: number;
  referralRewardKes: number;
  minWithdrawalKes: number;
  pochiLaBiasharaNumber: string;
  whatsappNumber: string;
  supportEmail: string;
  publicFeedEnabled: boolean;
  mpesaFeeLabel: string;
  bankTransferFeeKes: number;
  airtelFeeKes: number;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  userName: string;
  reference: string;
  type: TransactionType;
  method: PaymentMethod;
  amount: number;
  fee: number;
  netAmount: number;
  phone: string;
  status: TransactionStatus;
  environment: TransactionEnvironment;
  planTier?: PaidPlanTier;
  mpesaCode?: string;
  providerMessage: string;
  createdAt: string;
  updatedAt: string;
}

export interface WalletNotification {
  id: string;
  title: string;
  message: string;
  kind: 'success' | 'warning' | 'info' | 'error';
  environment: TransactionEnvironment;
  read: boolean;
  createdAt: string;
}

export interface NotificationTemplate {
  id: string;
  firstNameInitial: string;
  fullName?: string;
  action: 'deposit' | 'withdrawal' | 'task_approved' | 'referral';
  method?: 'M-Pesa' | 'Airtel Money' | 'Bank Transfer' | 'Task Wallet';
  location?: string;
  amount: number;
  message?: string;
  source?: 'demo_seed' | 'live_verified';
  createdAt?: string;
  enabled: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  minIntervalSec: number;
  maxIntervalSec: number;
}

export interface SupportTicket {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface PublicOverview {
  totalDemoAccounts: number;
  registeredMembersActual: number;
  tasksCompletedActual: number;
  totalSimulatedVolume: number;
  totalVerifiedPayoutsActual: number;
  countriesSupported: number;
  avgPromptSeconds: number;
  successRateDemo: number;
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'sandbox_demo';
  recentDemoFeed: Array<{
    id: string;
    label: string;
    maskedPhone?: string;
    action: 'deposit' | 'withdrawal' | 'task_approved' | 'referral';
    amount: number;
    createdAt: string;
  }>;
  templates: NotificationTemplate[];
  notificationSettings: NotificationSettings;
  platformSettings: PlatformSettings;
}

export interface MpesaChargeResponse {
  reference: string;
  status: 'pay_offline' | 'success' | 'failed';
  displayText: string;
  amount: number;
  currency: 'KES';
  phone: string;
  mode: 'live' | 'test' | 'sandbox_demo';
  environment: TransactionEnvironment;
}

export interface MpesaStatusResponse {
  reference: string;
  status: 'pending' | 'pay_offline' | 'success' | 'failed';
  message: string;
  amount: number;
  phone: string;
  paidAt?: string;
  environment: TransactionEnvironment;
  mode: 'live' | 'test' | 'sandbox_demo';
  updatedBalance?: number;
}

export interface MemberDashboardData {
  user: UserProfile;
  transactions: WalletTransaction[];
  submissions: TaskSubmission[];
  referrals: ReferralRecord[];
  notifications: WalletNotification[];
  paystackMode: 'live' | 'test' | 'sandbox_demo';
  platformSettings: PlatformSettings;
}

export interface AdminOverview {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    verifiedUsers: number;
    suspendedUsers: number;
    publishedTasks: number;
    pendingSubmissions: number;
    approvedSubmissions: number;
    pendingWithdrawals: number;
    demoTransactions: number;
    liveTransactions: number;
    demoVolume: number;
    liveVolume: number;
    pendingPrompts: number;
    supportTicketsCount: number;
    totalReferrals: number;
    totalReferralRewardsKes: number;
  };
  users: UserProfile[];
  tasks: TaskItem[];
  submissions: TaskSubmission[];
  transactions: WalletTransaction[];
  referrals: ReferralRecord[];
  auditLogs: AuditLogEntry[];
  templates: NotificationTemplate[];
  notificationSettings: NotificationSettings;
  platformSettings: PlatformSettings;
  supportTickets: SupportTicket[];
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'sandbox_demo';
}

export interface AppConfigStatus {
  paystackConfigured: boolean;
  paystackMode: 'live' | 'test' | 'sandbox_demo';
  supabaseConfigured: boolean;
  adminPasscodeFromEnv: boolean;
  adminClaimed: boolean;
}

export type TrustPageSlug =
  | 'about'
  | 'how-it-works'
  | 'terms'
  | 'privacy'
  | 'payments'
  | 'withdrawals'
  | 'faq'
  | 'support';
