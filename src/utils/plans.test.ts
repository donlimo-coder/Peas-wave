import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUpgradeCostKes,
  canAccessTask,
  getDefaultPlans,
  inferRequiredPlan,
  resolveTaskRequiredPlan,
} from './plans.ts';

test('inferRequiredPlan maps reward brackets to Basic, Pro, and Elite', () => {
  assert.equal(inferRequiredPlan(150), 'basic');
  assert.equal(inferRequiredPlan(350), 'basic');
  assert.equal(inferRequiredPlan(351), 'pro');
  assert.equal(inferRequiredPlan(650), 'pro');
  assert.equal(inferRequiredPlan(700), 'elite');
  assert.equal(inferRequiredPlan(1200), 'elite');
});

test('resolveTaskRequiredPlan respects explicit requiredPlan over reward inference', () => {
  assert.equal(resolveTaskRequiredPlan({ rewardKes: 200, requiredPlan: 'pro' }), 'pro');
  assert.equal(resolveTaskRequiredPlan({ rewardKes: 950 }), 'elite');
});

test('canAccessTask enforces hierarchical tier access', () => {
  assert.equal(canAccessTask('free', 'basic'), false);
  assert.equal(canAccessTask(undefined, 'basic'), false);
  assert.equal(canAccessTask('basic', 'basic'), true);
  assert.equal(canAccessTask('basic', 'pro'), false);
  assert.equal(canAccessTask('basic', 'elite'), false);
  assert.equal(canAccessTask('pro', 'basic'), true);
  assert.equal(canAccessTask('pro', 'pro'), true);
  assert.equal(canAccessTask('pro', 'elite'), false);
  assert.equal(canAccessTask('elite', 'basic'), true);
  assert.equal(canAccessTask('elite', 'pro'), true);
  assert.equal(canAccessTask('elite', 'elite'), true);
});

test('calculateUpgradeCostKes applies transparent upgrade credit and prevents charging for same/lower tier', () => {
  const plans = getDefaultPlans({
    basicPlanPriceKes: 250,
    proPlanPriceKes: 1500,
    elitePlanPriceKes: 3500,
  });

  assert.equal(calculateUpgradeCostKes('free', 'basic', plans), 250);
  assert.equal(calculateUpgradeCostKes('free', 'pro', plans), 1500);
  assert.equal(calculateUpgradeCostKes('free', 'elite', plans), 3500);

  assert.equal(calculateUpgradeCostKes('basic', 'pro', plans), 1250);
  assert.equal(calculateUpgradeCostKes('basic', 'elite', plans), 3250);
  assert.equal(calculateUpgradeCostKes('pro', 'elite', plans), 2000);

  assert.equal(calculateUpgradeCostKes('basic', 'basic', plans), 0);
  assert.equal(calculateUpgradeCostKes('pro', 'basic', plans), 0);
  assert.equal(calculateUpgradeCostKes('elite', 'pro', plans), 0);
});
