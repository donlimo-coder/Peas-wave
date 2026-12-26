import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortTasks,
  getSearchSuggestions,
  calculateReferralSummary,
  summarizeMemberSubmissions,
  validateNewTaskPayload,
} from './tasks';
import type { TaskItem, ReferralRecord, TaskSubmission } from '../types/pesawave';

const sampleTasks: TaskItem[] = [
  {
    id: 't1',
    title: 'Evaluate Swahili AI Responses',
    category: 'ai_training',
    shortDescription: 'Compare two AI answers for accuracy and natural tone.',
    instructions: ['Read prompt', 'Score accuracy'],
    requirements: ['Fluent Swahili', 'Laptop or phone'],
    rewardKes: 350,
    estimatedMinutes: 18,
    difficulty: 'intermediate',
    totalSlots: 50,
    remainingSlots: 12,
    sponsorLabel: 'Demo AI Lab',
    fundingStatus: 'funded_demo',
    evidencePrompt: 'Paste summary note',
    popularity: 95,
    published: true,
    createdAt: '2026-12-20T10:00:00Z',
  },
  {
    id: 't2',
    title: 'Verify Westlands Business Hours',
    category: 'map_reviews',
    shortDescription: 'Check street-level hours and category tags for shops.',
    instructions: ['Confirm opening hours'],
    requirements: ['Smartphone with GPS'],
    rewardKes: 180,
    estimatedMinutes: 10,
    difficulty: 'beginner',
    totalSlots: 100,
    remainingSlots: 40,
    sponsorLabel: 'Demo Geo Team',
    fundingStatus: 'funded_demo',
    evidencePrompt: 'Share verified listing URL',
    popularity: 82,
    published: true,
    createdAt: '2026-12-24T10:00:00Z',
  },
  {
    id: 't3',
    title: 'Test Checkout Usability on Mobile',
    category: 'website_testing',
    shortDescription: 'Record bugs during a mobile e-commerce checkout flow.',
    instructions: ['Walk through checkout'],
    requirements: ['Android or iOS'],
    rewardKes: 600,
    estimatedMinutes: 30,
    difficulty: 'advanced',
    totalSlots: 20,
    remainingSlots: 0,
    sponsorLabel: 'Demo Retail QA',
    fundingStatus: 'funded_demo',
    evidencePrompt: 'Share bug report summary',
    popularity: 99,
    published: true,
    createdAt: '2026-12-25T10:00:00Z',
  },
  {
    id: 't4',
    title: 'Unpublished Draft Survey',
    category: 'surveys',
    shortDescription: 'Internal draft survey not yet open.',
    instructions: ['Answer 5 questions'],
    requirements: ['Kenya resident'],
    rewardKes: 100,
    estimatedMinutes: 5,
    difficulty: 'beginner',
    totalSlots: 200,
    remainingSlots: 200,
    sponsorLabel: 'Internal',
    fundingStatus: 'funded_demo',
    evidencePrompt: 'Confirmation code',
    popularity: 10,
    published: false,
    createdAt: '2026-12-26T10:00:00Z',
  },
];

test('filterAndSortTasks filters by keyword, category, payout, difficulty, and availability', () => {
  const availableOnly = filterAndSortTasks(sampleTasks);
  assert.equal(availableOnly.length, 2);

  const byKeyword = filterAndSortTasks(sampleTasks, { query: 'swahili' });
  assert.equal(byKeyword.length, 1);
  assert.equal(byKeyword[0].id, 't1');

  const byMinPayout = filterAndSortTasks(sampleTasks, { minPayout: 300, onlyAvailable: false });
  assert.equal(byMinPayout.length, 2);
  assert.deepEqual(byMinPayout.map((t) => t.id), ['t3', 't1']);

  const newest = filterAndSortTasks(sampleTasks, { sortBy: 'newest', onlyAvailable: false });
  assert.equal(newest[0].id, 't3');

  const highest = filterAndSortTasks(sampleTasks, { sortBy: 'highest_paying', onlyAvailable: false });
  assert.equal(highest[0].id, 't3');
});

test('getSearchSuggestions returns default categories and matching tasks', () => {
  const defaults = getSearchSuggestions(sampleTasks, '');
  assert.ok(defaults.length >= 4);
  assert.equal(defaults[0].kind, 'category');

  const matched = getSearchSuggestions(sampleTasks, 'westlands');
  assert.equal(matched.length, 1);
  assert.equal(matched[0].label, 'Verify Westlands Business Hours');
});

test('calculateReferralSummary and summarizeMemberSubmissions aggregate accurately', () => {
  const referrals: ReferralRecord[] = [
    { id: 'r1', referrerUserId: 'u1', referredUserId: 'u2', referredUserName: 'Brian K.', referredCountry: 'Kenya', status: 'credited', rewardKes: 150, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'r2', referrerUserId: 'u1', referredUserId: 'u3', referredUserName: 'Faith A.', referredCountry: 'Uganda', status: 'eligible', rewardKes: 150, createdAt: '2026-12-10T00:00:00Z' },
    { id: 'r3', referrerUserId: 'u1', referredUserId: 'u4', referredUserName: 'David M.', referredCountry: 'Kenya', status: 'pending_verification', rewardKes: 150, createdAt: '2026-12-20T00:00:00Z' },
  ];
  const refSummary = calculateReferralSummary(referrals);
  assert.equal(refSummary.invitedCount, 3);
  assert.equal(refSummary.verifiedCount, 2);
  assert.equal(refSummary.creditedRewardKes, 150);
  assert.equal(refSummary.pendingRewardKes, 150);

  const subs: TaskSubmission[] = [
    { id: 's1', taskId: 't1', taskTitle: 'Task 1', category: 'ai_training', userId: 'u1', userName: 'Amina', rewardKes: 350, evidenceText: 'done', status: 'pending_review', submittedAt: '2026-12-20T00:00:00Z' },
    { id: 's2', taskId: 't2', taskTitle: 'Task 2', category: 'map_reviews', userId: 'u1', userName: 'Amina', rewardKes: 180, evidenceText: 'done', status: 'approved', submittedAt: '2026-12-19T00:00:00Z' },
  ];
  const subSummary = summarizeMemberSubmissions(subs);
  assert.equal(subSummary.pendingCount, 1);
  assert.equal(subSummary.pendingKes, 350);
  assert.equal(subSummary.approvedKes, 180);
});

test('validateNewTaskPayload enforces bounds and valid categories', () => {
  assert.equal(
    validateNewTaskPayload({
      title: 'Annotate Street Sign Images',
      category: 'data_annotation',
      shortDescription: 'Label road sign categories across 25 Nairobi street photos.',
      rewardKes: 250,
      estimatedMinutes: 15,
      totalSlots: 40,
    }).valid,
    true
  );
  assert.equal(
    validateNewTaskPayload({
      title: 'Bad',
      category: 'invalid_cat',
      shortDescription: 'short',
      rewardKes: 5,
      estimatedMinutes: 1,
      totalSlots: 0,
    }).valid,
    false
  );
});
