import type {
  ReferralRecord,
  TaskCategory,
  TaskDifficulty,
  TaskItem,
  TaskSubmission,
} from '../types/pesawave';

export interface TaskFilterOptions {
  query?: string;
  category?: TaskCategory | 'all';
  difficulty?: TaskDifficulty | 'all';
  minPayout?: number;
  maxPayout?: number;
  maxMinutes?: number;
  sortBy?: 'highest_paying' | 'newest' | 'popular';
  onlyAvailable?: boolean;
}

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  ai_training: 'AI Training',
  map_reviews: 'Map Reviews',
  website_testing: 'Website Testing',
  surveys: 'Surveys',
  app_testing: 'App Testing',
  product_reviews: 'Product Reviews',
  data_annotation: 'Data Annotation',
  online_research: 'Online Research',
};

export const DIFFICULTY_LABELS: Record<TaskDifficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export function filterAndSortTasks(tasks: TaskItem[], filters: TaskFilterOptions = {}): TaskItem[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  const category = filters.category ?? 'all';
  const difficulty = filters.difficulty ?? 'all';
  const minPayout = Number.isFinite(filters.minPayout) ? Number(filters.minPayout) : 0;
  const maxPayout =
    Number.isFinite(filters.maxPayout) && Number(filters.maxPayout) > 0
      ? Number(filters.maxPayout)
      : Number.POSITIVE_INFINITY;
  const maxMinutes =
    Number.isFinite(filters.maxMinutes) && Number(filters.maxMinutes) > 0
      ? Number(filters.maxMinutes)
      : Number.POSITIVE_INFINITY;
  const sortBy = filters.sortBy ?? 'popular';
  const onlyAvailable = filters.onlyAvailable ?? true;

  const filtered = tasks.filter((task) => {
    if (!task.published) return false;
    if (onlyAvailable && task.remainingSlots <= 0) return false;
    if (category !== 'all' && task.category !== category) return false;
    if (difficulty !== 'all' && task.difficulty !== difficulty) return false;
    if (task.rewardKes < minPayout) return false;
    if (task.rewardKes > maxPayout) return false;
    if (task.estimatedMinutes > maxMinutes) return false;

    if (!q) return true;
    const categoryText = CATEGORY_LABELS[task.category].toLowerCase();
    return (
      task.title.toLowerCase().includes(q) ||
      task.shortDescription.toLowerCase().includes(q) ||
      categoryText.includes(q) ||
      task.requirements.some((r) => r.toLowerCase().includes(q)) ||
      task.difficulty.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered];
  if (sortBy === 'highest_paying') {
    sorted.sort((a, b) => b.rewardKes - a.rewardKes || b.popularity - a.popularity);
  } else if (sortBy === 'newest') {
    sorted.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } else {
    sorted.sort((a, b) => b.popularity - a.popularity || b.rewardKes - a.rewardKes);
  }

  return sorted;
}

export interface SearchSuggestion {
  kind: 'category' | 'task' | 'keyword';
  label: string;
  query: string;
  category?: TaskCategory;
  rewardKes?: number;
}

export function getSearchSuggestions(tasks: TaskItem[], rawQuery: string, limit = 6): SearchSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  const suggestions: SearchSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: SearchSuggestion) => {
    const key = `${item.kind}:${item.label.toLowerCase()}`;
    if (!seen.has(key) && suggestions.length < limit) {
      seen.add(key);
      suggestions.push(item);
    }
  };

  if (!q) {
    // Default helpful quick suggestions
    pushUnique({ kind: 'category', label: 'AI Training', query: 'AI Training', category: 'ai_training' });
    pushUnique({ kind: 'category', label: 'Website Testing', query: 'Website Testing', category: 'website_testing' });
    pushUnique({ kind: 'category', label: 'Map Reviews', query: 'Map Reviews', category: 'map_reviews' });
    pushUnique({ kind: 'category', label: 'Data Annotation', query: 'Data Annotation', category: 'data_annotation' });
    pushUnique({ kind: 'category', label: 'Surveys', query: 'Surveys', category: 'surveys' });
    pushUnique({ kind: 'category', label: 'Online Research', query: 'Online Research', category: 'online_research' });
    return suggestions;
  }

  for (const [cat, label] of Object.entries(CATEGORY_LABELS) as Array<[TaskCategory, string]>) {
    if (label.toLowerCase().includes(q)) {
      pushUnique({ kind: 'category', label, query: label, category: cat });
    }
  }

  for (const task of tasks) {
    if (!task.published) continue;
    if (
      task.title.toLowerCase().includes(q) ||
      task.shortDescription.toLowerCase().includes(q)
    ) {
      pushUnique({
        kind: 'task',
        label: task.title,
        query: task.title,
        category: task.category,
        rewardKes: task.rewardKes,
      });
    }
  }

  return suggestions;
}

export function calculateReferralSummary(referrals: ReferralRecord[]) {
  const invitedCount = referrals.length;
  const verifiedCount = referrals.filter((r) => r.status === 'eligible' || r.status === 'credited').length;
  const creditedCount = referrals.filter((r) => r.status === 'credited').length;
  const pendingRewardKes = referrals
    .filter((r) => r.status === 'eligible')
    .reduce((sum, r) => sum + r.rewardKes, 0);
  const creditedRewardKes = referrals
    .filter((r) => r.status === 'credited')
    .reduce((sum, r) => sum + r.rewardKes, 0);

  return {
    invitedCount,
    verifiedCount,
    creditedCount,
    pendingRewardKes,
    creditedRewardKes,
  };
}

export function summarizeMemberSubmissions(submissions: TaskSubmission[]) {
  const pending = submissions.filter((s) => s.status === 'pending_review');
  const approved = submissions.filter((s) => s.status === 'approved');
  const rejected = submissions.filter((s) => s.status === 'rejected');

  return {
    pendingCount: pending.length,
    approvedCount: approved.length,
    rejectedCount: rejected.length,
    pendingKes: pending.reduce((sum, s) => sum + s.rewardKes, 0),
    approvedKes: approved.reduce((sum, s) => sum + s.rewardKes, 0),
  };
}

export function validateNewTaskPayload(input: {
  title?: string;
  category?: string;
  shortDescription?: string;
  rewardKes?: number;
  estimatedMinutes?: number;
  totalSlots?: number;
}): { valid: boolean; error?: string } {
  const title = (input.title ?? '').trim();
  if (title.length < 5 || title.length > 100) {
    return { valid: false, error: 'Task title must be between 5 and 100 characters.' };
  }
  const validCats = Object.keys(CATEGORY_LABELS);
  if (!input.category || !validCats.includes(input.category)) {
    return { valid: false, error: 'Choose a valid task category.' };
  }
  const desc = (input.shortDescription ?? '').trim();
  if (desc.length < 15 || desc.length > 400) {
    return { valid: false, error: 'Description must be between 15 and 400 characters.' };
  }
  const reward = Number(input.rewardKes);
  if (!Number.isFinite(reward) || reward < 20 || reward > 50000) {
    return { valid: false, error: 'Task payout must be between KSh 20 and KSh 50,000.' };
  }
  const mins = Number(input.estimatedMinutes);
  if (!Number.isFinite(mins) || mins < 2 || mins > 240) {
    return { valid: false, error: 'Estimated time must be between 2 and 240 minutes.' };
  }
  const slots = Number(input.totalSlots);
  if (!Number.isFinite(slots) || slots < 1 || slots > 10000) {
    return { valid: false, error: 'Total slots must be between 1 and 10,000.' };
  }
  return { valid: true };
}
