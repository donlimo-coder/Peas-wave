import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountStatus,
  AuditLogEntry,
  NotificationSettings,
  NotificationTemplate,
  PlatformSettings,
  ReferralRecord,
  SupportTicket,
  TaskItem,
  TaskSubmission,
  TransactionEnvironment,
  TransactionStatus,
  UserProfile,
  WalletNotification,
  WalletTransaction,
} from '../src/types/pesawave';
import { hashSecret, generateSessionToken, generateTxReference } from './security';
import { getPlanLabel, inferRequiredPlan } from '../src/utils/plans';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  role: 'user' | 'admin';
  createdAt: number;
}

const DB_FILE = path.resolve(process.cwd(), 'server', '.pesawave-state.json');

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 24 * 3600_000).toISOString();

interface PersistedSnapshot {
  users: StoredUser[];
  tasks: TaskItem[];
  submissions: TaskSubmission[];
  transactions: WalletTransaction[];
  referrals: ReferralRecord[];
  auditLogs: AuditLogEntry[];
  userNotifications: Array<[string, WalletNotification[]]>;
  supportTickets: SupportTicket[];
  notificationTemplates: NotificationTemplate[];
  notificationSettings: NotificationSettings;
  platformSettings: PlatformSettings;
  adminPasswordHash: string | null;
}

class PesaWaveStore {
  users: Map<string, StoredUser> = new Map();
  tasks: Map<string, TaskItem> = new Map();
  submissions: Map<string, TaskSubmission> = new Map();
  transactions: Map<string, WalletTransaction> = new Map(); // keyed by reference
  referrals: Map<string, ReferralRecord> = new Map();
  auditLogs: AuditLogEntry[] = [];
  userNotifications: Map<string, WalletNotification[]> = new Map();
  sessions: Map<string, SessionRecord> = new Map();
  supportTickets: SupportTicket[] = [];
  adminPasswordHash: string | null = null;

  platformSettings: PlatformSettings = {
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

  notificationTemplates: NotificationTemplate[] = [
    {
      id: 'tpl-1',
      firstNameInitial: 'Kevin M.',
      fullName: 'Kevin Mwangi',
      action: 'task_approved',
      method: 'Task Wallet',
      location: 'Kiambu',
      amount: 450,
      message: 'Task approved for Swahili & Sheng AI response evaluation.',
      source: 'demo_seed',
      createdAt: hoursAgo(1),
      enabled: true,
    },
    {
      id: 'tpl-2',
      firstNameInitial: 'Brian K.',
      fullName: 'Brian Kiprop',
      action: 'withdrawal',
      method: 'M-Pesa',
      location: 'Eldoret',
      amount: 1200,
      message: 'Sample M-Pesa withdrawal of KSh 1,200.',
      source: 'demo_seed',
      createdAt: hoursAgo(2),
      enabled: true,
    },
    {
      id: 'tpl-3',
      firstNameInitial: 'Faith A.',
      fullName: 'Faith Akinyi',
      action: 'task_approved',
      method: 'M-Pesa',
      location: 'Kisumu',
      amount: 650,
      message: 'Website checkout testing task approved.',
      source: 'demo_seed',
      createdAt: hoursAgo(3),
      enabled: true,
    },
    {
      id: 'tpl-4',
      firstNameInitial: 'Mercy C.',
      fullName: 'Mercy Chebet',
      action: 'referral',
      method: 'Task Wallet',
      location: 'Nakuru',
      amount: 150,
      message: 'Referral bonus credited after task verification.',
      source: 'demo_seed',
      createdAt: hoursAgo(4),
      enabled: true,
    },
    {
      id: 'tpl-5',
      firstNameInitial: 'Daniel K.',
      fullName: 'Daniel Kamau',
      action: 'withdrawal',
      method: 'Airtel Money',
      location: 'Nairobi',
      amount: 850,
      message: 'Sample Airtel Money payout of KSh 850.',
      source: 'demo_seed',
      createdAt: hoursAgo(5),
      enabled: true,
    },
    {
      id: 'tpl-6',
      firstNameInitial: 'Wanjiru N.',
      fullName: 'Wanjiru Njoroge',
      action: 'task_approved',
      method: 'M-Pesa',
      location: 'Thika',
      amount: 580,
      message: 'East Africa tech hub research assignment approved.',
      source: 'demo_seed',
      createdAt: hoursAgo(6),
      enabled: true,
    },
    {
      id: 'tpl-7',
      firstNameInitial: 'Samuel O.',
      fullName: 'Samuel Ochieng',
      action: 'withdrawal',
      method: 'Bank Transfer',
      location: 'Mombasa',
      amount: 2500,
      message: 'Sample bank transfer payout of KSh 2,500.',
      source: 'demo_seed',
      createdAt: hoursAgo(7),
      enabled: true,
    },
    {
      id: 'tpl-8',
      firstNameInitial: 'Grace M.',
      fullName: 'Grace Muthoni',
      action: 'deposit',
      method: 'M-Pesa',
      location: 'Nairobi',
      amount: 500,
      message: 'Sample M-Pesa deposit record.',
      source: 'demo_seed',
      createdAt: hoursAgo(8),
      enabled: true,
    },
    {
      id: 'tpl-9',
      firstNameInitial: 'Dennis M.',
      fullName: 'Dennis Mutua',
      action: 'withdrawal',
      method: 'M-Pesa',
      location: 'Machakos',
      amount: 1450,
      message: 'Sample M-Pesa withdrawal of KSh 1,450.',
      source: 'demo_seed',
      createdAt: hoursAgo(10),
      enabled: true,
    },
    {
      id: 'tpl-10',
      firstNameInitial: 'Linet W.',
      fullName: 'Linet Wambui',
      action: 'task_approved',
      method: 'Task Wallet',
      location: 'Nyeri',
      amount: 520,
      message: 'Delivery app onboarding usability review approved.',
      source: 'demo_seed',
      createdAt: hoursAgo(12),
      enabled: true,
    },
  ];

  notificationSettings: NotificationSettings = {
    enabled: true,
    minIntervalSec: 6,
    maxIntervalSec: 13,
  };

  constructor() {
    if (!this.loadFromDisk()) {
      this.seed();
      this.persist();
    }
  }

  private loadFromDisk(): boolean {
    try {
      if (!fs.existsSync(DB_FILE)) return false;
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const data = JSON.parse(raw) as Partial<PersistedSnapshot>;
      if (!Array.isArray(data.users) || !Array.isArray(data.tasks) || data.users.length === 0) {
        return false;
      }
      this.users = new Map(
        data.users.map((u) => [u.id, { ...u, planTier: u.planTier ?? 'free' }])
      );
      this.tasks = new Map(
        data.tasks.map((t) => [t.id, { ...t, requiredPlan: t.requiredPlan ?? inferRequiredPlan(t.rewardKes) }])
      );
      this.submissions = new Map((data.submissions ?? []).map((s) => [s.id, s]));
      this.transactions = new Map((data.transactions ?? []).map((tx) => [tx.reference, tx]));
      this.referrals = new Map((data.referrals ?? []).map((r) => [r.id, r]));
      this.auditLogs = data.auditLogs ?? [];
      this.userNotifications = new Map(data.userNotifications ?? []);
      this.supportTickets = data.supportTickets ?? [];
      if (data.notificationTemplates?.length) this.notificationTemplates = data.notificationTemplates;
      if (data.notificationSettings) this.notificationSettings = data.notificationSettings;
      if (data.platformSettings) {
        this.platformSettings = {
          ...this.platformSettings,
          ...data.platformSettings,
          pochiLaBiasharaNumber: data.platformSettings.pochiLaBiasharaNumber || '0186482375',
          whatsappNumber: data.platformSettings.whatsappNumber || '0769014233',
        };
      }
      this.adminPasswordHash = data.adminPasswordHash ?? null;
      return true;
    } catch {
      return false;
    }
  }

  persist(): void {
    try {
      const snapshot: PersistedSnapshot = {
        users: Array.from(this.users.values()),
        tasks: Array.from(this.tasks.values()),
        submissions: Array.from(this.submissions.values()),
        transactions: Array.from(this.transactions.values()),
        referrals: Array.from(this.referrals.values()),
        auditLogs: this.auditLogs.slice(0, 250),
        userNotifications: Array.from(this.userNotifications.entries()),
        supportTickets: this.supportTickets.slice(0, 200),
        notificationTemplates: this.notificationTemplates,
        notificationSettings: this.notificationSettings,
        platformSettings: this.platformSettings,
        adminPasswordHash: this.adminPasswordHash,
      };
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('Failed to persist PesaWave store:', err);
    }
  }

  private seed() {
    const demoPasswordHash = hashSecret('DemoWave2026!');

    const seedUsers: StoredUser[] = [
      {
        id: 'usr-amina',
        fullName: 'Amina Wanjiku',
        email: 'amina@pesawave.co.ke',
        phone: '+254712345678',
        county: 'Nairobi',
        country: 'Kenya',
        status: 'active',
        verified: false,
        activationFeePaid: false,
        planTier: 'free',
        publicFeedConsent: true,
        referralCode: 'AMINA254',
        createdAt: daysAgo(45),
        balance: 0,
        pendingEarnings: 0,
        totalEarnings: 0,
        totalDeposits: 0,
        totalWithdrawals: 0,
        referralEarnings: 0,
        completedTasks: 0,
        avatarUrl: '/src/assets/images/kenyan_entrepreneur_portrait_1798305068079.jpg',
        passwordHash: demoPasswordHash,
      },
      {
        id: 'usr-kevin',
        fullName: 'Kevin Mwangi',
        email: 'kevin.m@pesawave.co.ke',
        phone: '+254722890123',
        county: 'Kiambu',
        country: 'Kenya',
        status: 'active',
        verified: true,
        activationFeePaid: true,
        planTier: 'pro',
        planActivatedAt: daysAgo(28),
        publicFeedConsent: true,
        referralCode: 'KEVINM01',
        referredBy: 'usr-amina',
        createdAt: daysAgo(30),
        balance: 8400,
        pendingEarnings: 250,
        totalEarnings: 6850,
        totalDeposits: 15200,
        totalWithdrawals: 6800,
        referralEarnings: 150,
        completedTasks: 11,
        passwordHash: demoPasswordHash,
      },
      {
        id: 'usr-faith',
        fullName: 'Faith Akinyi',
        email: 'faith.a@pesawave.co.ke',
        phone: '+254798456321',
        county: 'Kisumu',
        country: 'Kenya',
        status: 'active',
        verified: true,
        activationFeePaid: true,
        planTier: 'basic',
        planActivatedAt: daysAgo(20),
        publicFeedConsent: false,
        referralCode: 'FAITHA99',
        referredBy: 'usr-amina',
        createdAt: daysAgo(21),
        balance: 14200,
        pendingEarnings: 0,
        totalEarnings: 8900,
        totalDeposits: 19700,
        totalWithdrawals: 5500,
        referralEarnings: 0,
        completedTasks: 14,
        passwordHash: demoPasswordHash,
      },
      {
        id: 'usr-brian',
        fullName: 'Brian Kiprop',
        email: 'brian.k@pesawave.co.ke',
        phone: '+254110234567',
        county: 'Uasin Gishu',
        country: 'Kenya',
        status: 'active',
        verified: false,
        activationFeePaid: false,
        planTier: 'free',
        publicFeedConsent: true,
        referralCode: 'BRIANK07',
        referredBy: 'usr-amina',
        createdAt: daysAgo(12),
        balance: 3150,
        pendingEarnings: 0,
        totalEarnings: 1850,
        totalDeposits: 6400,
        totalWithdrawals: 3250,
        referralEarnings: 0,
        completedTasks: 4,
        passwordHash: demoPasswordHash,
      },
      {
        id: 'usr-mary',
        fullName: 'Mary Wambui',
        email: 'mary.w@pesawave.co.ke',
        phone: '+254701987654',
        county: 'Mombasa',
        country: 'Kenya',
        status: 'suspended',
        verified: false,
        activationFeePaid: false,
        planTier: 'free',
        publicFeedConsent: false,
        referralCode: 'MARYW44',
        createdAt: daysAgo(6),
        balance: 920,
        pendingEarnings: 0,
        totalEarnings: 420,
        totalDeposits: 2500,
        totalWithdrawals: 1580,
        referralEarnings: 0,
        completedTasks: 2,
        passwordHash: demoPasswordHash,
      },
    ];

    for (const u of seedUsers) {
      this.users.set(u.id, u);
    }

    const seedTasks: TaskItem[] = [
      {
        id: 'tsk-ai-swahili',
        title: 'Evaluate Swahili & Sheng AI Responses',
        category: 'ai_training',
        shortDescription: 'Compare pairs of AI-generated customer-care replies in Swahili and Kenyan English for accuracy, warmth, and cultural fit.',
        instructions: [
          'Review the 6 sample customer-support prompts provided in your task brief.',
          'Rate Response A vs Response B on factual clarity, respectful Kenyan phrasing, and conciseness.',
          'Write a brief justification (2–3 sentences per prompt) explaining your choice.',
          'Submit your completed rubric summary text or link for QA review.',
        ],
        requirements: [
          'Fluent in English and Swahili',
          'Attention to linguistic nuance',
          'Smartphone or laptop with stable internet',
        ],
        rewardKes: 450,
        estimatedMinutes: 22,
        difficulty: 'intermediate',
        requiredPlan: 'pro',
        totalSlots: 120,
        remainingSlots: 42,
        sponsorLabel: 'Demo AI Language Program',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Paste your preference ratings (e.g. Q1: A — reason...) and brief quality notes.',
        popularity: 98,
        published: true,
        createdAt: daysAgo(2),
      },
      {
        id: 'tsk-map-nairobi',
        title: 'Verify Business Hours & Pins in Westlands & Kilimani',
        category: 'map_reviews',
        shortDescription: 'Confirm storefront names, opening hours, and landmark directions for 8 public commercial venues using desktop or mobile checks.',
        instructions: [
          'Open the listed business entries and cross-check public websites or phone directories.',
          'Flag any closed shops, incorrect map categories, or missing weekday hours.',
          'Do not submit fabricated reviews; verify strictly factual directory metadata.',
          'Submit your structured verification checklist.',
        ],
        requirements: [
          'Familiarity with Kenyan urban areas',
          'Smartphone or desktop browser',
          'Accurate copy-editing skills',
        ],
        rewardKes: 250,
        estimatedMinutes: 14,
        difficulty: 'beginner',
        requiredPlan: 'basic',
        totalSlots: 200,
        remainingSlots: 86,
        sponsorLabel: 'Demo East Africa Geo Dataset',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Enter the verified business names, hours confirmed, and any corrections noted.',
        popularity: 94,
        published: true,
        createdAt: daysAgo(1),
      },
      {
        id: 'tsk-web-checkout',
        title: 'Audit Mobile E-Commerce Checkout Flow',
        category: 'website_testing',
        shortDescription: 'Test cart totals, form validation, and mobile-money error messaging on a staging Kenyan retail site and log UX issues.',
        instructions: [
          'Navigate the test storefront on a mobile screen width (390px or phone).',
          'Complete 3 test scenarios: empty cart, promo code typo, and checkout validation.',
          'Document any clipping, slow buttons, or confusing copy with clear reproduction steps.',
        ],
        requirements: [
          'Modern mobile browser (Chrome or Safari)',
          'Clear bug-writing ability',
          'No coding required',
        ],
        rewardKes: 650,
        estimatedMinutes: 28,
        difficulty: 'intermediate',
        requiredPlan: 'pro',
        totalSlots: 45,
        remainingSlots: 17,
        sponsorLabel: 'Demo Digital Commerce QA',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'List the bugs or UX observations you discovered, device model, and browser used.',
        popularity: 92,
        published: true,
        createdAt: daysAgo(3),
      },
      {
        id: 'tsk-survey-fintech',
        title: 'Digital Savings & Mobile Money Habits Survey',
        category: 'surveys',
        shortDescription: 'Share honest, anonymous feedback on how Kenyans budget monthly bills, mobile savings goals, and digital transfer fees.',
        instructions: [
          'Answer all 14 multiple-choice and 2 short-response questions honestly.',
          'Responses are aggregated anonymously for product transparency research.',
          'Include a short reflection on what makes a digital wallet trustworthy.',
        ],
        requirements: [
          'Age 18+ residing in Kenya or East Africa',
          'Uses mobile money services regularly',
        ],
        rewardKes: 150,
        estimatedMinutes: 8,
        difficulty: 'beginner',
        requiredPlan: 'basic',
        totalSlots: 300,
        remainingSlots: 164,
        sponsorLabel: 'Demo Consumer Insights Study',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Provide your short reflection and confirm the top 2 fee concerns you selected.',
        popularity: 96,
        published: true,
        createdAt: hoursAgo(14),
      },
      {
        id: 'tsk-app-onboarding',
        title: 'First-Time Onboarding Review for Delivery App',
        category: 'app_testing',
        shortDescription: 'Evaluate account sign-up clarity, address pin accuracy, and notification wording for a new logistics mobile app prototype.',
        instructions: [
          'Walk through the 5 onboarding screens and permission requests.',
          'Score each screen from 1 to 5 on clarity and explain one improvement.',
          'Report any broken links or unclear fee descriptions.',
        ],
        requirements: [
          'Android 11+ or iOS 15+ device',
          'Structured written feedback in English',
        ],
        rewardKes: 520,
        estimatedMinutes: 25,
        difficulty: 'intermediate',
        requiredPlan: 'pro',
        totalSlots: 60,
        remainingSlots: 23,
        sponsorLabel: 'Demo Mobility Beta Program',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Paste your 5-screen usability scores and top 3 recommended improvements.',
        popularity: 88,
        published: true,
        createdAt: daysAgo(4),
      },
      {
        id: 'tsk-product-packaging',
        title: 'Solar Lighting Product Manual & Label Review',
        category: 'product_reviews',
        shortDescription: 'Read two consumer quick-start leaflets for household solar kits and highlight confusing installation instructions.',
        instructions: [
          'Review warranty duration, charging indicators, and safety icon clarity.',
          'Identify any jargon a first-time rural household user might misread.',
          'Suggest clearer wording in English or Swahili.',
        ],
        requirements: [
          'Strong reading comprehension',
          'Practical consumer eye for detail',
        ],
        rewardKes: 280,
        estimatedMinutes: 15,
        difficulty: 'beginner',
        requiredPlan: 'basic',
        totalSlots: 90,
        remainingSlots: 51,
        sponsorLabel: 'Demo CleanTech Research',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'List 3 unclear terms you found and your suggested plain-language rewrites.',
        popularity: 79,
        published: true,
        createdAt: daysAgo(5),
      },
      {
        id: 'tsk-data-receipts',
        title: 'Categorize Synthetic Agricultural Produce Logs',
        category: 'data_annotation',
        shortDescription: 'Tag 30 anonymized market price entries with standardized crop categories, county codes, and unit measurements.',
        instructions: [
          'Apply the exact taxonomy labels (e.g., maize-90kg, tomato-crate, beans-kg).',
          'Flag duplicate rows or impossible unit weights (e.g., negative kg).',
          'Double-check county spelling consistency before submitting.',
        ],
        requirements: [
          'Spreadsheet or structured-list comfort',
          'High accuracy (>95% rubric pass)',
        ],
        rewardKes: 380,
        estimatedMinutes: 20,
        difficulty: 'intermediate',
        requiredPlan: 'pro',
        totalSlots: 80,
        remainingSlots: 29,
        sponsorLabel: 'Demo AgriData Initiative',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Submit your cleaned summary count of tagged rows and flagged anomalies.',
        popularity: 86,
        published: true,
        createdAt: daysAgo(2),
      },
      {
        id: 'tsk-research-universities',
        title: 'Compile Public Tech Hub Directory — East Africa',
        category: 'online_research',
        shortDescription: 'Verify active innovation hubs, coworking spaces, and official contact URLs across Nairobi, Kampala, Kigali, and Dar es Salaam.',
        instructions: [
          'Confirm at least 5 active hubs with official HTTPS website URLs.',
          'Note city, primary focus (AI, fintech, agri-tech), and public program link.',
          'Verify each site resolves properly and belongs to the named organization.',
        ],
        requirements: [
          'Strong web verification skills',
          'Citation accuracy required',
        ],
        rewardKes: 580,
        estimatedMinutes: 30,
        difficulty: 'advanced',
        requiredPlan: 'pro',
        totalSlots: 35,
        remainingSlots: 14,
        sponsorLabel: 'Demo Regional Ecosystem Map',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Provide your 5 verified hubs with city, focus area, and official URL.',
        popularity: 91,
        published: true,
        createdAt: daysAgo(1),
      },
      {
        id: 'tsk-elite-ai-redteam',
        title: 'AI Safety & Financial Advice Red-Team Evaluation',
        category: 'ai_training',
        shortDescription: 'Stress-test bilingual East African AI prompts for hallucinated loan rates, scam patterns, and policy edge cases.',
        instructions: [
          'Review the 10 high-stakes financial & customer-protection scenarios provided.',
          'Document any inaccurate interest calculations, missing disclaimers, or risky advice.',
          'Provide corrected, compliant model response recommendations for each failure.',
        ],
        requirements: [
          'Active Elite membership tier',
          'Strong analytical writing & fact-checking skills',
          'Basic familiarity with mobile money consumer protection',
        ],
        rewardKes: 950,
        estimatedMinutes: 40,
        difficulty: 'advanced',
        requiredPlan: 'elite',
        totalSlots: 25,
        remainingSlots: 11,
        sponsorLabel: 'Demo AI Safety Evaluation Lab',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Paste your structured vulnerability findings and recommended safe responses.',
        popularity: 97,
        published: true,
        createdAt: hoursAgo(9),
      },
      {
        id: 'tsk-elite-fintech-qa',
        title: 'Full Multi-Device Mobile Fintech QA Audit',
        category: 'website_testing',
        shortDescription: 'Execute a complete end-to-end regression audit across registration, deposit messaging, receipt exports, and accessibility checks.',
        instructions: [
          'Run the 12-point functional checklist on both mobile viewport and desktop browser.',
          'Record severity ratings (Blocker / Major / Minor) with reproduction steps.',
          'Verify keyboard focus order, contrast legibility, and clear fee disclosures.',
        ],
        requirements: [
          'Active Elite membership tier',
          'Prior QA, UX, or structured testing experience',
          'Access to both mobile and desktop screens',
        ],
        rewardKes: 1200,
        estimatedMinutes: 50,
        difficulty: 'advanced',
        requiredPlan: 'elite',
        totalSlots: 18,
        remainingSlots: 8,
        sponsorLabel: 'Demo Pan-African Fintech QA Guild',
        fundingStatus: 'funded_demo',
        evidencePrompt: 'Submit your 12-point test matrix summary with severity tags and repro notes.',
        popularity: 95,
        published: true,
        createdAt: hoursAgo(6),
      },
    ];

    for (const t of seedTasks) {
      this.tasks.set(t.id, t);
    }

    const seedSubs: TaskSubmission[] = [
      {
        id: 'sub-1',
        taskId: 'tsk-ai-swahili',
        taskTitle: 'Evaluate Swahili & Sheng AI Responses',
        category: 'ai_training',
        userId: 'usr-amina',
        userName: 'Amina Wanjiku',
        rewardKes: 450,
        evidenceText: 'Q1: Response A preferred for polite Swahili greeting; Q2: B concise on M-Pesa fee summary; Q3–Q6 completed with full tone rubric.',
        status: 'pending_review',
        submittedAt: hoursAgo(4),
      },
      {
        id: 'sub-2',
        taskId: 'tsk-map-nairobi',
        taskTitle: 'Verify Business Hours & Pins in Westlands & Kilimani',
        category: 'map_reviews',
        userId: 'usr-kevin',
        userName: 'Kevin Mwangi',
        rewardKes: 250,
        evidenceText: 'Verified 8 venues along Waiyaki Way & Argwings Kodhek Rd. Flagged 1 relocated pharmacy and updated Saturday closing times.',
        status: 'pending_review',
        submittedAt: hoursAgo(7),
      },
      {
        id: 'sub-3',
        taskId: 'tsk-survey-fintech',
        taskTitle: 'Digital Savings & Mobile Money Habits Survey',
        category: 'surveys',
        userId: 'usr-amina',
        userName: 'Amina Wanjiku',
        rewardKes: 150,
        evidenceText: 'Completed all 14 survey questions. Top priorities: upfront fee visibility and fast confirmation codes.',
        status: 'approved',
        reviewNote: 'Quality checked and approved.',
        submittedAt: daysAgo(3),
        reviewedAt: daysAgo(2),
        reviewedBy: 'Admin Operations',
      },
    ];

    for (const s of seedSubs) {
      this.submissions.set(s.id, s);
    }

    const seedReferrals: ReferralRecord[] = [
      {
        id: 'ref-1',
        referrerUserId: 'usr-amina',
        referredUserId: 'usr-kevin',
        referredUserName: 'Kevin M.',
        referredCountry: 'Kenya',
        status: 'credited',
        rewardKes: 150,
        createdAt: daysAgo(30),
        creditedAt: daysAgo(25),
      },
      {
        id: 'ref-2',
        referrerUserId: 'usr-amina',
        referredUserId: 'usr-faith',
        referredUserName: 'Faith A.',
        referredCountry: 'Kenya',
        status: 'credited',
        rewardKes: 150,
        createdAt: daysAgo(21),
        creditedAt: daysAgo(18),
      },
      {
        id: 'ref-3',
        referrerUserId: 'usr-amina',
        referredUserId: 'usr-brian',
        referredUserName: 'Brian K.',
        referredCountry: 'Kenya',
        status: 'pending_verification',
        rewardKes: 150,
        createdAt: daysAgo(12),
      },
    ];

    for (const r of seedReferrals) {
      this.referrals.set(r.id, r);
    }

    const seedTxs: WalletTransaction[] = [
      {
        id: 'tx-103',
        userId: 'usr-kevin',
        userName: 'Kevin Mwangi',
        reference: 'PW-PAY-61E5F6',
        type: 'withdrawal',
        method: 'mpesa_withdrawal',
        amount: 1000,
        fee: 15,
        netAmount: 1000,
        phone: '+254722890123',
        status: 'processing',
        environment: 'live',
        providerMessage: 'Awaiting payout verification',
        createdAt: hoursAgo(26),
        updatedAt: hoursAgo(26),
      },
      {
        id: 'tx-105',
        userId: 'usr-faith',
        userName: 'Faith Akinyi',
        reference: 'PW-DEP-43J9K0',
        type: 'deposit',
        method: 'mpesa_stk',
        amount: 200,
        fee: 0,
        netAmount: 200,
        phone: '+254798456321',
        status: 'completed',
        environment: 'live',
        providerMessage: 'M-Pesa deposit credited',
        createdAt: hoursAgo(34),
        updatedAt: hoursAgo(34),
      },
      {
        id: 'tx-106',
        userId: 'usr-mary',
        userName: 'Mary Wambui',
        reference: 'PW-DEP-29P3Q4',
        type: 'deposit',
        method: 'mpesa_stk',
        amount: 500,
        fee: 0,
        netAmount: 500,
        phone: '+254701987654',
        status: 'failed',
        environment: 'live',
        providerMessage: 'Timeout: handset prompt not approved',
        createdAt: hoursAgo(92),
        updatedAt: hoursAgo(92),
      },
    ];

    for (const tx of seedTxs) {
      this.transactions.set(tx.reference, tx);
    }

    this.auditLogs = [
      {
        id: 'aud-1',
        actor: 'System Seed',
        action: 'TASK_APPROVED',
        targetType: 'submission',
        targetId: 'sub-3',
        amountKes: 150,
        summary: 'Approved survey submission for Amina Wanjiku (+KSh 150).',
        createdAt: daysAgo(2),
      },
      {
        id: 'aud-2',
        actor: 'System Seed',
        action: 'REFERRAL_CREDITED',
        targetType: 'referral',
        targetId: 'ref-2',
        amountKes: 150,
        summary: 'Credited verified referral bonus to Amina Wanjiku for Faith A.',
        createdAt: daysAgo(18),
      },
    ];

    this.userNotifications.set('usr-amina', [
      {
        id: 'notif-1',
        title: 'Welcome to PESAWAVE',
        message: 'Your balance is KSh 0.00. Pay the one-time KSh 250 activation fee to unlock jobs and start earning.',
        kind: 'info',
        environment: 'live',
        read: false,
        createdAt: hoursAgo(2),
      },
    ]);

    this.supportTickets = [
      {
        id: 'sup-1',
        name: 'Joseph Kamau',
        email: 'joseph.k@example.co.ke',
        phone: '+254723445566',
        topic: 'Paystack Setup',
        message: 'Where should I configure the x-paystack-signature webhook URL inside Paystack Dashboard?',
        status: 'open',
        createdAt: hoursAgo(12),
      },
    ];
  }

  toPublicUser(user: StoredUser): UserProfile {
    const { passwordHash: _passwordHash, ...profile } = user;
    return profile;
  }

  logAudit(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) {
    this.auditLogs.unshift({
      ...entry,
      id: generateTxReference('AUD'),
      createdAt: new Date().toISOString(),
    });
    this.auditLogs = this.auditLogs.slice(0, 250);
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const target = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === target) {
        return u;
      }
    }
    return undefined;
  }

  findUserByReferralCode(code: string): StoredUser | undefined {
    const target = code.trim().toUpperCase();
    if (!target) return undefined;
    for (const u of this.users.values()) {
      if (u.referralCode.toUpperCase() === target) {
        return u;
      }
    }
    return undefined;
  }

  generateUniqueReferralCode(fullName: string): string {
    const clean = fullName.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 5) || 'WAVE';
    for (let i = 0; i < 10; i++) {
      const candidate = `${clean}${Math.floor(100 + Math.random() * 899)}`;
      if (!this.findUserByReferralCode(candidate)) return candidate;
    }
    return `PW${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  createSession(userId: string, role: 'user' | 'admin'): SessionRecord {
    const token = generateSessionToken();
    const record: SessionRecord = {
      token,
      userId,
      role,
      createdAt: Date.now(),
    };
    this.sessions.set(token, record);
    return record;
  }

  getSession(authHeader: string | undefined): SessionRecord | undefined {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
    const token = authHeader.slice(7).trim();
    if (!token) return undefined;
    return this.sessions.get(token);
  }

  deleteSession(authHeader: string | undefined): void {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return;
    const token = authHeader.slice(7).trim();
    this.sessions.delete(token);
  }

  pushNotification(
    userId: string,
    title: string,
    message: string,
    kind: WalletNotification['kind'],
    environment: TransactionEnvironment
  ) {
    const list = this.userNotifications.get(userId) ?? [];
    list.unshift({
      id: generateTxReference('NTF'),
      title,
      message,
      kind,
      environment,
      read: false,
      createdAt: new Date().toISOString(),
    });
    this.userNotifications.set(userId, list.slice(0, 50));
  }

  getUserTransactions(userId: string): WalletTransaction[] {
    return Array.from(this.transactions.values())
      .filter((tx) => tx.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getAllTransactions(): WalletTransaction[] {
    return Array.from(this.transactions.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getUserSubmissions(userId: string): TaskSubmission[] {
    return Array.from(this.submissions.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }

  getAllSubmissions(): TaskSubmission[] {
    return Array.from(this.submissions.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  getUserReferrals(userId: string): ReferralRecord[] {
    return Array.from(this.referrals.values())
      .filter((r) => r.referrerUserId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getAllReferrals(): ReferralRecord[] {
    return Array.from(this.referrals.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getAllTasks(): TaskItem[] {
    return Array.from(this.tasks.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  markTransactionPaid(reference: string, providerMessage: string): WalletTransaction | null {
    const tx = this.transactions.get(reference);
    if (!tx) return null;
    if (tx.status === 'completed') return tx; // idempotent

    tx.status = 'completed';
    tx.providerMessage = providerMessage;
    tx.updatedAt = new Date().toISOString();

    const user = this.users.get(tx.userId);
    if (user && tx.type === 'deposit') {
      user.balance += tx.amount;
      user.totalDeposits += tx.amount;
      this.pushNotification(
        user.id,
        tx.environment === 'live' ? 'M-Pesa payment confirmed' : 'Demo M-Pesa deposit confirmed',
        `KSh ${tx.amount.toLocaleString('en-KE')} received (Ref: ${tx.reference}).`,
        'success',
        tx.environment
      );
    } else if (user && tx.type === 'activation_fee') {
      user.activationFeePaid = true;
      user.verified = true;
      this.pushNotification(
        user.id,
        'Account verification complete',
        `Your activation payment (${tx.reference}) has been recorded.`,
        'success',
        tx.environment
      );
    } else if (user && tx.type === 'plan_activation' && tx.planTier) {
      user.planTier = tx.planTier;
      user.planActivatedAt = new Date().toISOString();
      user.activationFeePaid = true;
      user.verified = true;
      this.pushNotification(
        user.id,
        `${getPlanLabel(tx.planTier)} Plan Activated`,
        `Your ${getPlanLabel(tx.planTier)} access tier is now active (${tx.reference}).`,
        'success',
        tx.environment
      );
      this.logAudit({
        actor: tx.environment === 'live' ? 'Paystack Webhook' : 'Demo M-Pesa Confirmation',
        action: 'PLAN_ACTIVATED',
        targetType: 'plan',
        targetId: user.id,
        amountKes: tx.amount,
        summary: `Activated ${getPlanLabel(tx.planTier)} plan for ${user.fullName} (Ref: ${tx.reference}).`,
      });
    }

    this.persist();
    return tx;
  }

  markTransactionFailed(reference: string, providerMessage: string): WalletTransaction | null {
    const tx = this.transactions.get(reference);
    if (!tx) return null;
    if (tx.status === 'completed') return tx;

    tx.status = 'failed';
    tx.providerMessage = providerMessage;
    tx.updatedAt = new Date().toISOString();

    const user = this.users.get(tx.userId);
    if (user) {
      this.pushNotification(
        user.id,
        'M-Pesa prompt not completed',
        `${providerMessage} (Ref: ${tx.reference}).`,
        'error',
        tx.environment
      );
    }
    this.persist();
    return tx;
  }

  updateWithdrawalStatus(reference: string, nextStatus: TransactionStatus, note: string, actor: string): WalletTransaction | null {
    const tx = this.transactions.get(reference);
    if (!tx || tx.type !== 'withdrawal') return null;
    const prevStatus = tx.status;
    if (prevStatus === nextStatus) return tx;

    // Never allow flipping a refunded/failed withdrawal to completed without fresh request
    if (prevStatus === 'failed' && nextStatus === 'completed') return tx;

    tx.status = nextStatus;
    tx.providerMessage = note || tx.providerMessage;
    tx.updatedAt = new Date().toISOString();

    const user = this.users.get(tx.userId);
    if (user) {
      if (nextStatus === 'failed' && prevStatus !== 'failed') {
        const refundTotal = tx.amount + tx.fee;
        user.balance += refundTotal;
        user.totalWithdrawals = Math.max(0, user.totalWithdrawals - tx.amount);
        this.pushNotification(
          user.id,
          'Withdrawal failed — balance refunded',
          `KSh ${refundTotal.toLocaleString('en-KE')} was returned to your balance (${tx.reference}).`,
          'warning',
          tx.environment
        );
      } else if (nextStatus === 'completed') {
        this.pushNotification(
          user.id,
          'Withdrawal successful',
          `KSh ${tx.amount.toLocaleString('en-KE')} payout marked successful (${tx.reference}).`,
          'success',
          tx.environment
        );
      } else if (nextStatus === 'processing') {
        this.pushNotification(
          user.id,
          'Your withdrawal is being processed',
          `Payout ${tx.reference} for KSh ${tx.amount.toLocaleString('en-KE')} is now processing.`,
          'info',
          tx.environment
        );
      }
    }

    if (nextStatus === 'completed' && user && user.publicFeedConsent) {
      this.recordPaymentPopup({
        fullName: user.fullName,
        action: 'withdrawal',
        method:
          tx.method === 'bank_transfer'
            ? 'Bank Transfer'
            : tx.method === 'airtel_money'
              ? 'Airtel Money'
              : 'M-Pesa',
        location: user.county || user.country,
        amount: tx.amount,
        message: `Withdrawal confirmed for ${user.fullName}.`,
        source: 'live_verified',
      });
    }

    this.logAudit({
      actor,
      action: `WITHDRAWAL_${nextStatus.toUpperCase()}`,
      targetType: 'withdrawal',
      targetId: tx.reference,
      amountKes: tx.amount,
      summary: `${actor} updated withdrawal ${tx.reference} from ${prevStatus} to ${nextStatus}.`,
    });

    this.persist();
    return tx;
  }

  recordPaymentPopup(entry: {
    fullName: string;
    action: 'deposit' | 'withdrawal' | 'task_approved' | 'referral';
    method?: 'M-Pesa' | 'Airtel Money' | 'Bank Transfer' | 'Task Wallet';
    location?: string;
    amount: number;
    message?: string;
    source: 'demo_seed' | 'live_verified';
  }): NotificationTemplate {
    const cleanName = entry.fullName.trim();
    const parts = cleanName.split(/\s+/);
    const shortName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : cleanName;
    const record: NotificationTemplate = {
      id: generateTxReference('POP'),
      firstNameInitial: shortName,
      fullName: cleanName,
      action: entry.action,
      method: entry.method ?? 'M-Pesa',
      location: entry.location?.trim() || 'Kenya',
      amount: entry.amount,
      message: entry.message,
      source: entry.source,
      createdAt: new Date().toISOString(),
      enabled: true,
    };
    this.notificationTemplates.unshift(record);
    if (this.notificationTemplates.length > 60) {
      this.notificationTemplates = this.notificationTemplates.slice(0, 60);
    }
    return record;
  }

  reviewSubmission(submissionId: string, decision: 'approved' | 'rejected', reviewNote: string, actor: string): TaskSubmission | null {
    const sub = this.submissions.get(submissionId);
    if (!sub || sub.status !== 'pending_review') return null;

    const user = this.users.get(sub.userId);
    const task = this.tasks.get(sub.taskId);

    sub.status = decision;
    sub.reviewNote = reviewNote.trim() || (decision === 'approved' ? 'Approved after quality review.' : 'Submission did not meet brief requirements.');
    sub.reviewedAt = new Date().toISOString();
    sub.reviewedBy = actor;

    if (user) {
      user.pendingEarnings = Math.max(0, user.pendingEarnings - sub.rewardKes);
      if (decision === 'approved') {
        user.balance += sub.rewardKes;
        user.totalEarnings += sub.rewardKes;
        user.completedTasks += 1;

        const ref = generateTxReference('PW-TASK');
        this.transactions.set(ref, {
          id: generateTxReference('TX'),
          userId: user.id,
          userName: user.fullName,
          reference: ref,
          type: 'task_earning',
          method: 'task_payout',
          amount: sub.rewardKes,
          fee: 0,
          netAmount: sub.rewardKes,
          phone: user.phone,
          status: 'completed',
          environment: task?.fundingStatus === 'funded_live' ? 'live' : 'demo',
          providerMessage: `Approved task: ${sub.taskTitle}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        this.pushNotification(
          user.id,
          'Your task has been approved',
          `KES ${sub.rewardKes.toLocaleString('en-KE')} has been credited to your wallet for "${sub.taskTitle}".`,
          'success',
          task?.fundingStatus === 'funded_live' ? 'live' : 'demo'
        );

        if (user.publicFeedConsent) {
          this.recordPaymentPopup({
            fullName: user.fullName,
            action: 'task_approved',
            method: 'Task Wallet',
            location: user.county || user.country,
            amount: sub.rewardKes,
            message: `Task approved: ${sub.taskTitle}`,
            source: 'live_verified',
          });
        }

        // Credit referral reward if eligible (only once per referred user)
        if (user.referredBy) {
          for (const rec of this.referrals.values()) {
            if (rec.referredUserId === user.id && rec.status !== 'credited') {
              const referrer = this.users.get(rec.referrerUserId);
              if (referrer && user.verified) {
                rec.status = 'credited';
                rec.rewardKes = this.platformSettings.referralRewardKes;
                rec.creditedAt = new Date().toISOString();
                referrer.balance += rec.rewardKes;
                referrer.referralEarnings += rec.rewardKes;
                referrer.totalEarnings += rec.rewardKes;

                const refTx = generateTxReference('PW-REF');
                this.transactions.set(refTx, {
                  id: generateTxReference('TX'),
                  userId: referrer.id,
                  userName: referrer.fullName,
                  reference: refTx,
                  type: 'referral_bonus',
                  method: 'referral_credit',
                  amount: rec.rewardKes,
                  fee: 0,
                  netAmount: rec.rewardKes,
                  phone: referrer.phone,
                  status: 'completed',
                  environment: 'demo',
                  providerMessage: `Verified referral reward: ${rec.referredUserName} completed first approved task`,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                });

                this.pushNotification(
                  referrer.id,
                  'Referral reward credited',
                  `KES ${rec.rewardKes.toLocaleString('en-KE')} earned from verified referral ${rec.referredUserName}.`,
                  'success',
                  'demo'
                );

                if (referrer.publicFeedConsent) {
                  this.recordPaymentPopup({
                    fullName: referrer.fullName,
                    action: 'referral',
                    method: 'Task Wallet',
                    location: referrer.county || referrer.country,
                    amount: rec.rewardKes,
                    message: `Verified referral bonus credited (${rec.referredUserName}).`,
                    source: 'live_verified',
                  });
                }

                this.logAudit({
                  actor,
                  action: 'REFERRAL_CREDITED',
                  targetType: 'referral',
                  targetId: rec.id,
                  amountKes: rec.rewardKes,
                  summary: `Auto-credited KSh ${rec.rewardKes} referral bonus to ${referrer.fullName}.`,
                });
              } else if (rec.status === 'pending_verification') {
                rec.status = 'eligible';
              }
            }
          }
        }
      } else {
        // Restore slot on rejection
        if (task && task.remainingSlots < task.totalSlots) {
          task.remainingSlots += 1;
        }
        this.pushNotification(
          user.id,
          'Task submission needs revision',
          `"${sub.taskTitle}" was rejected: ${sub.reviewNote}`,
          'warning',
          'demo'
        );
      }
    }

    this.logAudit({
      actor,
      action: decision === 'approved' ? 'SUBMISSION_APPROVED' : 'SUBMISSION_REJECTED',
      targetType: 'submission',
      targetId: sub.id,
      amountKes: decision === 'approved' ? sub.rewardKes : 0,
      summary: `${actor} ${decision} submission for "${sub.taskTitle}" (${sub.userName}).`,
    });

    this.persist();
    return sub;
  }

  setUserStatus(userId: string, status: AccountStatus): StoredUser | null {
    const user = this.users.get(userId);
    if (!user) return null;
    user.status = status;
    this.persist();
    return user;
  }

  setUserVerified(userId: string, verified: boolean, actor: string): StoredUser | null {
    const user = this.users.get(userId);
    if (!user) return null;
    user.verified = verified;
    if (verified) {
      this.pushNotification(
        user.id,
        'Your account verification is complete',
        'Your account is now verified for task payouts and withdrawals.',
        'success',
        'demo'
      );
      for (const rec of this.referrals.values()) {
        if (rec.referredUserId === user.id && rec.status === 'pending_verification') {
          rec.status = 'eligible';
        }
      }
    }
    this.logAudit({
      actor,
      action: verified ? 'USER_VERIFIED' : 'USER_UNVERIFIED',
      targetType: 'user',
      targetId: user.id,
      summary: `${actor} marked ${user.fullName} as ${verified ? 'verified' : 'unverified'}.`,
    });
    this.persist();
    return user;
  }
}

export const store = new PesaWaveStore();
