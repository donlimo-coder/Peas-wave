export type PlanTier = 'free' | 'basic' | 'pro' | 'elite';
export type PaidPlanTier = Exclude<PlanTier, 'free'>;

export interface PlanPricingSettings {
  basicPlanPriceKes: number;
  proPlanPriceKes: number;
  elitePlanPriceKes: number;
}

export interface MembershipPlan {
  id: PaidPlanTier;
  name: string;
  priceKes: number;
  tagline: string;
  highlights: string[];
  badge?: string;
}

export const PLAN_RANK: Record<PlanTier, number> = {
  free: 0,
  basic: 1,
  pro: 2,
  elite: 3,
};

export const PLAN_LABELS: Record<PlanTier, string> = {
  free: 'Free Browser',
  basic: 'Basic',
  pro: 'Pro',
  elite: 'Elite',
};

export const PAID_PLAN_IDS: PaidPlanTier[] = ['basic', 'pro', 'elite'];

export const DEFAULT_PLAN_PRICES: PlanPricingSettings = {
  basicPlanPriceKes: 250,
  proPlanPriceKes: 1500,
  elitePlanPriceKes: 3500,
};

export function isPaidPlanTier(value: unknown): value is PaidPlanTier {
  return value === 'basic' || value === 'pro' || value === 'elite';
}

export function isPlanTier(value: unknown): value is PlanTier {
  return value === 'free' || isPaidPlanTier(value);
}

export function getPlanLabel(tier: PlanTier | undefined): string {
  if (!tier) return PLAN_LABELS.free;
  return PLAN_LABELS[tier] ?? PLAN_LABELS.free;
}

export function getDefaultPlans(settings?: Partial<PlanPricingSettings>): MembershipPlan[] {
  const basic = Number.isFinite(settings?.basicPlanPriceKes) && Number(settings?.basicPlanPriceKes) > 0
    ? Math.round(Number(settings!.basicPlanPriceKes))
    : DEFAULT_PLAN_PRICES.basicPlanPriceKes;
  const pro = Number.isFinite(settings?.proPlanPriceKes) && Number(settings?.proPlanPriceKes) > 0
    ? Math.round(Number(settings!.proPlanPriceKes))
    : DEFAULT_PLAN_PRICES.proPlanPriceKes;
  const elite = Number.isFinite(settings?.elitePlanPriceKes) && Number(settings?.elitePlanPriceKes) > 0
    ? Math.round(Number(settings!.elitePlanPriceKes))
    : DEFAULT_PLAN_PRICES.elitePlanPriceKes;

  return [
    {
      id: 'basic',
      name: 'Basic',
      priceKes: basic,
      tagline: 'Starter access to verified micro-tasks and everyday surveys.',
      highlights: [
        'Unlock Basic micro-tasks (typically KSh 120 – 350)',
        'Map reviews, surveys & starter data labeling',
        'Standard M-Pesa & bank wallet withdrawals',
        'Full access to member referral link rewards',
      ],
    },
    {
      id: 'pro',
      name: 'Pro',
      priceKes: pro,
      tagline: 'Higher-paying digital assignments and product evaluations.',
      badge: 'Most Popular',
      highlights: [
        'Everything in Basic plus Pro task queues',
        'Higher-paying AI evaluation & UX testing (KSh 400 – 699)',
        'Priority queue visibility for fresh assignments',
        'Transparent upgrade credit from Basic',
      ],
    },
    {
      id: 'elite',
      name: 'Elite',
      priceKes: elite,
      tagline: 'Full access to specialist QA, research & AI red-team queues.',
      badge: 'Top Tier',
      highlights: [
        'All Basic, Pro & Elite tasks unlocked',
        'Specialist payouts (KSh 700+ per approved task)',
        'Deep fintech QA, red-teaming & market audits',
        'Transparent upgrade credit from Basic or Pro',
      ],
    },
  ];
}

export function inferRequiredPlan(rewardKes: number): PaidPlanTier {
  if (rewardKes >= 700) return 'elite';
  if (rewardKes >= 351) return 'pro';
  return 'basic';
}

export function resolveTaskRequiredPlan(task: { requiredPlan?: PaidPlanTier; rewardKes: number }): PaidPlanTier {
  if (task.requiredPlan && isPaidPlanTier(task.requiredPlan)) {
    return task.requiredPlan;
  }
  return inferRequiredPlan(task.rewardKes);
}

export function canAccessTask(userPlan: PlanTier | undefined, requiredPlan: PaidPlanTier): boolean {
  const rank = PLAN_RANK[userPlan ?? 'free'] ?? 0;
  return rank >= PLAN_RANK[requiredPlan];
}

export function calculateUpgradeCostKes(
  currentPlan: PlanTier | undefined,
  targetPlan: PaidPlanTier,
  plans: MembershipPlan[] = getDefaultPlans(),
): number {
  const activeTier: PlanTier = currentPlan && isPlanTier(currentPlan) ? currentPlan : 'free';
  if (PLAN_RANK[activeTier] >= PLAN_RANK[targetPlan]) {
    return 0;
  }
  const targetPrice = plans.find((p) => p.id === targetPlan)?.priceKes ?? DEFAULT_PLAN_PRICES[`${targetPlan}PlanPriceKes` as keyof PlanPricingSettings];
  if (activeTier === 'free') {
    return Math.max(0, Math.round(targetPrice));
  }
  const currentPrice = plans.find((p) => p.id === activeTier)?.priceKes ?? 0;
  return Math.max(0, Math.round(targetPrice - currentPrice));
}
