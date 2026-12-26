import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, History, Lock, Search, SlidersHorizontal, X } from 'lucide-react';
import type { TaskCategory, TaskDifficulty, TaskItem, UserProfile } from '../types/pesawave';
import {
  CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  filterAndSortTasks,
  getSearchSuggestions,
} from '../utils/tasks';
import { canAccessTask, getPlanLabel, resolveTaskRequiredPlan } from '../utils/plans';
import { formatKES } from '../utils/fintech';

interface SearchResultsPageProps {
  tasks: TaskItem[];
  currentUser?: UserProfile | null;
  initialQuery?: string;
  initialCategory?: TaskCategory | 'all';
  onBack: () => void;
  onOpenDashboard?: () => void;
  onSelectTask: (task: TaskItem) => void;
}

const HISTORY_KEY = 'pesawave_search_history_v1';

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6).map(String) : [];
  } catch {
    return [];
  }
}

export function SearchResultsPage({
  tasks,
  currentUser,
  initialQuery = '',
  initialCategory = 'all',
  onBack,
  onOpenDashboard,
  onSelectTask,
}: SearchResultsPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<TaskCategory | 'all'>(initialCategory);
  const [difficulty, setDifficulty] = useState<TaskDifficulty | 'all'>('all');
  const [minPayout, setMinPayout] = useState('');
  const [maxPayout, setMaxPayout] = useState('');
  const [maxMinutes, setMaxMinutes] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'highest_paying' | 'newest'>('highest_paying');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory());

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setHistory((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // storage unavailable
      }
      return next;
    });
  };

  const suggestions = useMemo(() => getSearchSuggestions(tasks, query, 6), [tasks, query]);

  const results = useMemo(
    () =>
      filterAndSortTasks(tasks, {
        query,
        category,
        difficulty,
        minPayout: minPayout ? Number(minPayout) : undefined,
        maxPayout: maxPayout ? Number(maxPayout) : undefined,
        maxMinutes: maxMinutes ? Number(maxMinutes) : undefined,
        sortBy,
        onlyAvailable: false,
      }),
    [tasks, query, category, difficulty, minPayout, maxPayout, maxMinutes, sortBy]
  );

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setDifficulty('all');
    setMinPayout('');
    setMaxPayout('');
    setMaxMinutes('');
    setSortBy('highest_paying');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordSearch(query);
    setShowSuggestions(false);
  };

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100">
      <div className="border-b border-white/10 bg-[#0A1428]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Homepage
                </button>
                {currentUser && onOpenDashboard && (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F0C954] hover:text-white"
                  >
                    Go to Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Explore Verified Opportunities
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Search across AI training, website testing, map reviews, surveys, app testing, data annotation and research.
              </p>
            </div>
            <p className="font-mono text-xs text-slate-300 tabular-nums">
              {results.length} {results.length === 1 ? 'task' : 'tasks'} available
            </p>
          </div>

          {/* Search bar with instant suggestions */}
          <div className="relative max-w-3xl">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => window.setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Search AI training, Swahili, map reviews, website testing..."
                aria-label="Search digital tasks"
                className="w-full rounded-xl border border-slate-700/80 bg-[#050B18] py-3.5 pl-11 pr-24 text-sm text-white placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/20"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Search
              </button>
            </form>

            {showSuggestions && (suggestions.length > 0 || history.length > 0) && (
              <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border border-slate-700/80 bg-[#0A1428] p-3 shadow-2xl">
                {history.length > 0 && !query.trim() && (
                  <div className="mb-3 pb-3 border-b border-white/10">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                      <span className="inline-flex items-center gap-1">
                        <History className="h-3 w-3" aria-hidden="true" />
                        Recent searches
                      </span>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setHistory([]);
                          try {
                            localStorage.removeItem(HISTORY_KEY);
                          } catch {
                            // noop
                          }
                        }}
                        className="hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {history.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setQuery(term);
                            setShowSuggestions(false);
                          }}
                          className="rounded-md bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 mb-1.5">Suggestions</p>
                <ul className="space-y-1">
                  {suggestions.map((s) => (
                    <li key={`${s.kind}-${s.label}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (s.kind === 'category' && s.category) {
                            setCategory(s.category);
                            setQuery('');
                          } else {
                            setQuery(s.query);
                            recordSearch(s.query);
                          }
                          setShowSuggestions(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/5"
                      >
                        <span>
                          {s.label}
                          <span className="ml-2 text-slate-500">
                            {s.kind === 'category' ? 'Category' : 'Task'}
                          </span>
                        </span>
                        {s.rewardKes && (
                          <span className="font-mono text-[#F0C954] tabular-nums">
                            {formatKES(s.rewardKes)}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Interactive category filter bar */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                category === 'all'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              All Categories
            </button>
            {(Object.entries(CATEGORY_LABELS) as Array<[TaskCategory, string]>).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === id
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters & Results Grid */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="pw-glass rounded-xl p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300 pb-2">
              <SlidersHorizontal className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <span>Filters</span>
            </div>

            <div className="w-36">
              <label htmlFor="flt-diff" className="block text-[11px] text-slate-400">
                Difficulty
              </label>
              <select
                id="flt-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as TaskDifficulty | 'all')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 text-xs text-white"
              >
                <option value="all">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="w-28">
              <label htmlFor="flt-min" className="block text-[11px] text-slate-400">
                Min KSh
              </label>
              <input
                id="flt-min"
                type="number"
                min={0}
                placeholder="0"
                value={minPayout}
                onChange={(e) => setMinPayout(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="w-28">
              <label htmlFor="flt-max" className="block text-[11px] text-slate-400">
                Max KSh
              </label>
              <input
                id="flt-max"
                type="number"
                min={0}
                placeholder="1000"
                value={maxPayout}
                onChange={(e) => setMaxPayout(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="w-32">
              <label htmlFor="flt-time" className="block text-[11px] text-slate-400">
                Max Time (min)
              </label>
              <input
                id="flt-time"
                type="number"
                min={0}
                placeholder="60"
                value={maxMinutes}
                onChange={(e) => setMaxMinutes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="w-40">
              <label htmlFor="flt-sort" className="block text-[11px] text-slate-400">
                Sort By
              </label>
              <select
                id="flt-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'popular' | 'highest_paying' | 'newest')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#050B18] px-2.5 py-2 text-xs text-white"
              >
                <option value="highest_paying">Highest Paying</option>
                <option value="newest">Newest First</option>
                <option value="popular">Most Popular</option>
              </select>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="pw-glass rounded-2xl p-12 text-center">
            <h2 className="font-display text-lg font-semibold text-white">No matching tasks found</h2>
            <p className="mt-2 text-sm text-slate-400">
              Try broadening your payout range, clearing keywords, or selecting All Categories.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Show All Tasks
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {results.map((task) => {
              const requiredPlan = resolveTaskRequiredPlan(task);
              const locked = Boolean(currentUser && !canAccessTask(currentUser.planTier, requiredPlan));
              return (
                <article
                  key={task.id}
                  className="pw-glass flex flex-col justify-between rounded-2xl p-6 transition-colors hover:border-[#38BDF8]/40"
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
                    <h2 className="mt-3 font-display text-lg font-bold text-white leading-snug">
                      {task.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300 line-clamp-3">
                      {task.shortDescription}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/10 space-y-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-slate-400">Reward</p>
                        <p className="font-mono text-xl font-bold text-[#F0C954] tabular-nums">
                          {formatKES(task.rewardKes)}
                        </p>
                      </div>
                      <div className="text-right text-xs text-slate-400">
                        <p className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {task.estimatedMinutes} min
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums">
                          {task.remainingSlots} of {task.totalSlots} slots left
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                    >
                      {locked ? `Requires ${getPlanLabel(requiredPlan)} Plan` : 'Start Task'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
