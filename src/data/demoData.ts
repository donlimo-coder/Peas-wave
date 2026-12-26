import type { NotificationTemplate, TaskCategory } from '../types/pesawave';

export const HERO_WAVE_IMAGE = '/src/assets/images/hero_digital_wave_bg_1798317790894.jpg';
export const HERO_IMAGE = '/src/assets/images/hero_nairobi_fintech_1798305068026.jpg';
export const AI_WORKSPACE_IMAGE = '/src/assets/images/ai_training_workspace_1798317790405.jpg';
export const MOBILE_EARNING_IMAGE = '/src/assets/images/mobile_earning_africa_1798317790475.jpg';
export const FOUNDER_AVATAR = '/src/assets/images/kenyan_entrepreneur_portrait_1798305068079.jpg';
export const BUSINESS_IMAGE = '/src/assets/images/kenyan_business_owner_1798305068334.jpg';
export const PHONE_SHOWCASE_IMAGE = '/src/assets/images/mpesa_mobile_showcase_1798305069048.jpg';

export const WAYS_TO_EARN_CATEGORIES: Array<{
  id: TaskCategory;
  title: string;
  description: string;
  typicalReward: string;
  typicalTime: string;
}> = [
  {
    id: 'ai_training',
    title: 'AI Training',
    description: 'Label images, evaluate AI responses and classify information to improve artificial intelligence systems.',
    typicalReward: 'KSh 180 – 650',
    typicalTime: '12 – 30 min',
  },
  {
    id: 'map_reviews',
    title: 'Map Reviews',
    description: 'Perform legitimate location verification, business information checks and mapping assignments.',
    typicalReward: 'KSh 120 – 320',
    typicalTime: '8 – 20 min',
  },
  {
    id: 'website_testing',
    title: 'Website Testing',
    description: 'Test website functionality, report bugs and evaluate user experiences across desktop and mobile.',
    typicalReward: 'KSh 350 – 850',
    typicalTime: '20 – 40 min',
  },
  {
    id: 'surveys',
    title: 'Surveys',
    description: 'Complete genuine research surveys and structured questionnaires funded by African brands and researchers.',
    typicalReward: 'KSh 80 – 250',
    typicalTime: '5 – 15 min',
  },
  {
    id: 'app_testing',
    title: 'App Testing',
    description: 'Test mobile applications before launch and provide structured usability and performance feedback.',
    typicalReward: 'KSh 300 – 700',
    typicalTime: '15 – 35 min',
  },
  {
    id: 'product_reviews',
    title: 'Product Reviews',
    description: 'Complete legitimate product research, packaging feedback and consumer comparison assignments.',
    typicalReward: 'KSh 150 – 420',
    typicalTime: '10 – 22 min',
  },
  {
    id: 'data_annotation',
    title: 'Data Annotation',
    description: 'Categorize, organize and label structured text, audio and image datasets with quality guidelines.',
    typicalReward: 'KSh 200 – 550',
    typicalTime: '15 – 30 min',
  },
  {
    id: 'online_research',
    title: 'Online Research',
    description: 'Conduct focused market research, citation checks and public business information verification.',
    typicalReward: 'KSh 220 – 600',
    typicalTime: '15 – 35 min',
  },
];

export const INITIAL_DEMO_NOTIFICATIONS: NotificationTemplate[] = [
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
    message: 'M-Pesa withdrawal of KSh 1,200.',
    source: 'demo_seed',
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
    message: 'Airtel Money payout of KSh 850.',
    source: 'demo_seed',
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
    message: 'Bank transfer payout of KSh 2,500.',
    source: 'demo_seed',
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
    message: 'M-Pesa deposit record.',
    source: 'demo_seed',
    enabled: true,
  },
];

export const AFRICAN_COUNTRIES = [
  'Kenya',
  'Uganda',
  'Tanzania',
  'Rwanda',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Ethiopia',
];

export const KENYAN_COUNTIES = [
  'Nairobi',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Kiambu',
  'Uasin Gishu',
  'Machakos',
  'Kajiado',
  'Nyeri',
  'Meru',
];

export const FAQ_ITEMS = [
  {
    q: 'How do members earn money on PESAWAVE?',
    a: 'Registered members browse funded micro-tasks across AI training, website testing, map reviews, surveys, app testing, data annotation and online research. Every task states its exact payout in KES, estimated completion time, requirements and evidence instructions upfront before you start.',
  },
  {
    q: 'How are activity cards and payouts verified?',
    a: 'Activity cards reflect records managed in the PESAWAVE database. Live payouts are credited only after review and payment verification.',
  },
  {
    q: 'Is there a KES 100 account activation fee?',
    a: 'The platform supports an optional, transparently disclosed KES 100 account activation fee that can be toggled by administrators. When enabled, it is clearly shown before registration completes, explains exactly what it covers (identity & M-Pesa phone verification setup), and never guarantees task earnings.',
  },
  {
    q: 'How do M-Pesa withdrawals and transaction statuses work?',
    a: 'Members enter their registered Kenyan mobile number (+2547... or +2541...), specify a withdrawal amount and review any applicable transaction fee upfront. Statuses follow Pending → Processing → Successful (or Failed). Withdrawals are never marked successful until confirmed.',
  },
  {
    q: 'Are there hidden fees to withdraw legitimate earnings?',
    a: 'No. Every withdrawal shows the exact charge tier before you confirm. Amounts up to KSh 100 carry KSh 0 fee in our standard schedule, and higher tiers display transparent Kenyan mobile-money processing fees before submission.',
  },
  {
    q: 'How does the referral programme work?',
    a: 'Every member receives a unique referral link inside the dashboard. Referral rewards are only credited after the invited member completes account verification and earns approval on their first eligible task—never merely for signing up.',
  },
  {
    q: 'Does PESAWAVE ever collect or store my M-Pesa PIN?',
    a: 'Never. Any M-Pesa PIN prompt runs exclusively inside Safaricom\'s SIM Toolkit on your handset. PESAWAVE never collects or stores your PIN.',
  },
];

export interface ChartPoint {
  label: string;
  earnings: number;
  deposits: number;
  withdrawals: number;
  balance: number;
}

export const ACTIVITY_SERIES: Record<'7D' | '30D' | '90D', ChartPoint[]> = {
  '7D': [
    { label: 'Mon', earnings: 450, deposits: 1200, withdrawals: 400, balance: 18450 },
    { label: 'Tue', earnings: 620, deposits: 850, withdrawals: 1100, balance: 18900 },
    { label: 'Wed', earnings: 880, deposits: 2400, withdrawals: 600, balance: 20400 },
    { label: 'Thu', earnings: 350, deposits: 1500, withdrawals: 300, balance: 21350 },
    { label: 'Fri', earnings: 1120, deposits: 3200, withdrawals: 1400, balance: 23000 },
    { label: 'Sat', earnings: 740, deposits: 1800, withdrawals: 900, balance: 23900 },
    { label: 'Sun', earnings: 950, deposits: 1450, withdrawals: 500, balance: 24850 },
  ],
  '30D': [
    { label: 'Wk 1', earnings: 2400, deposits: 6200, withdrawals: 2400, balance: 14800 },
    { label: 'Wk 2', earnings: 3150, deposits: 4900, withdrawals: 3100, balance: 16600 },
    { label: 'Wk 3', earnings: 4800, deposits: 8400, withdrawals: 2900, balance: 22100 },
    { label: 'Wk 4', earnings: 3920, deposits: 6850, withdrawals: 4100, balance: 24850 },
  ],
  '90D': [
    { label: 'Oct', earnings: 9200, deposits: 18500, withdrawals: 9200, balance: 12900 },
    { label: 'Nov', earnings: 12800, deposits: 24100, withdrawals: 15400, balance: 21600 },
    { label: 'Dec', earnings: 14270, deposits: 21800, withdrawals: 18550, balance: 24850 },
  ],
};

export const PAYSTACK_TEST_NUMBERS = [
  { number: '0712345678', outcome: 'Standard Kenyan Safaricom format', note: 'Normalizes to +254712345678' },
  { number: '0110234567', outcome: 'Safaricom 011 prefix format', note: 'Normalizes to +254110234567' },
];
