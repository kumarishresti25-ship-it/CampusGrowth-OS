import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CompactHistoricalDataset, CampaignScenarioOverride } from '../types/growth';
import { expandCompactDataset } from './datasetLoader';
import {
  buildAnalystContext,
  computeGrowthAnalytics,
  getActiveTargetForDate,
  getTaskDeadlineState,
} from './analyticsEngine';
import { buildDefaultStarterTasks, DEFAULT_FORECAST_SETTINGS } from './seedData';

const compactRaw = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'public/data/historicalDataset.json'), 'utf-8')
) as CompactHistoricalDataset;
const dataset = expandCompactDataset(compactRaw);

test('deduplicates stable IDs and computes exact verified baseline KPIs at 2025-04-20', () => {
  const res = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-20',
    campaignFilter: 'ALL',
    scenarioOverrides: {},
    forecast: DEFAULT_FORECAST_SETTINGS,
  });

  // Deduplication checks
  assert.equal(res.audit.dailyMarketingRaw, 483);
  assert.equal(res.audit.dailyMarketingUnique, 481);
  assert.equal(res.audit.dailyMarketingDupesRemoved, 2);
  assert.equal(res.audit.regHistoryRaw, 5911);
  assert.equal(res.audit.regHistoryUnique, 5907);
  assert.equal(res.audit.regHistoryDupesRemoved, 4);
  assert.equal(res.audit.checkInsRaw, 3390);
  assert.equal(res.audit.checkInsUnique, 3370);
  assert.equal(res.audit.checkInsDupesRemoved, 20);
  assert.equal(res.audit.duplicateNameCollisions, 3);

  // Core external funnel KPIs
  assert.equal(res.kpis.identifiedExternalPeople, 3625);
  assert.equal(res.kpis.externalRegistrations, 2800);
  assert.equal(res.kpis.confirmedRegistrations, 2500);
  assert.equal(res.kpis.uniqueVerifiedAttendees, 2050);
  assert.equal(res.kpis.registeredAttendees, 1925);
  assert.equal(res.kpis.unattributedWalkInAttendees, 125);
  assert.equal(res.kpis.marketingExpenditureInr, 274000);
  assert.equal(res.kpis.approvedBudgetInr, 300000);
  assert.equal(res.kpis.remainingBudgetInr, 26000);
  assert.equal(res.kpis.costPerUniqueAttendeeInr, 133.66);
});

test('selects correct historical target version and spend for earlier snapshot dates', () => {
  const launchTarget = getActiveTargetForDate(dataset.targets, '2025-03-14');
  assert.equal(launchTarget.target_version, 'Attendee launch plan');
  assert.equal(launchTarget.unique_external_visitors_goal, 1800);
  assert.equal(launchTarget.marketing_budget_inr, 240000);

  const revisedTarget = getActiveTargetForDate(dataset.targets, '2025-03-15');
  assert.equal(revisedTarget.target_version, 'Attendee revised plan');
  assert.equal(revisedTarget.unique_external_visitors_goal, 2200);
  assert.equal(revisedTarget.marketing_budget_inr, 300000);

  // Snapshot on event close (2025-04-13) excludes post-event credits (-2000 Apr 16, -500 Apr 18)
  const eventClose = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-13',
    campaignFilter: 'ALL',
    scenarioOverrides: {},
    forecast: DEFAULT_FORECAST_SETTINGS,
  });
  assert.equal(eventClose.kpis.marketingExpenditureInr, 276500);
  assert.equal(eventClose.kpis.uniqueVerifiedAttendees, 2050);
});

test('ranks campaign cost per attendee accurately and updates immediately on scenario spend edit', () => {
  const base = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-20',
    campaignFilter: 'ALL',
    scenarioOverrides: {},
    forecast: DEFAULT_FORECAST_SETTINGS,
  });

  const c05 = base.campaigns.find((c) => c.campaignId === 'C05')!;
  const c02 = base.campaigns.find((c) => c.campaignId === 'C02')!;
  const c03 = base.campaigns.find((c) => c.campaignId === 'C03')!;

  assert.equal(c05.costPerAttendeeInr, 69.09); // Student Referrals lowest
  assert.equal(c02.costPerAttendeeInr, 273.53); // Paid Social
  assert.equal(c03.costPerAttendeeInr, 337.14); // Creator Partners highest

  // Edit Paid Social spend from 93,000 -> 83,000 (-10,000)
  const overrides: Record<string, CampaignScenarioOverride> = {
    C02: {
      campaignId: 'C02',
      actualSpendInr: 83000,
      updatedAt: '2025-04-20T12:00:00Z',
    },
  };
  const edited = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-20',
    campaignFilter: 'ALL',
    scenarioOverrides: overrides,
    forecast: DEFAULT_FORECAST_SETTINGS,
  });

  const c02Edited = edited.campaigns.find((c) => c.campaignId === 'C02')!;
  assert.equal(edited.hasScenarioEdits, true);
  assert.equal(c02Edited.actualSpendInr, 83000);
  assert.equal(c02Edited.costPerAttendeeInr, 244.12); // 83000 / 340
  assert.equal(edited.kpis.marketingExpenditureInr, 264000);
  assert.equal(edited.kpis.remainingBudgetInr, 36000);
});

test('analyst context includes overdue tasks, forecast targets, and unavailable data disclosures', () => {
  const analytics = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-20',
    campaignFilter: 'ALL',
    scenarioOverrides: {},
    forecast: DEFAULT_FORECAST_SETTINGS,
  });
  const tasks = buildDefaultStarterTasks('2026-11-29');
  const overdue = tasks.filter((t) => getTaskDeadlineState(t, '2026-11-29') === 'overdue');
  assert.ok(overdue.length >= 2, 'Starter tasks should include overdue items');

  const ctx = buildAnalystContext(analytics, DEFAULT_FORECAST_SETTINGS, tasks, dataset.meta);
  const unavailable = ctx.explicitlyUnavailableData as string[];
  assert.ok(unavailable.some((u) => u.toLowerCase().includes('venue capacity')));
  assert.ok(unavailable.some((u) => u.toLowerCase().includes('demographics')));
});

test('includes custom zero-attendee campaigns in analyst context and updates remaining budget on budget edits', () => {
  const overrides: Record<string, CampaignScenarioOverride> = {
    C02: {
      campaignId: 'C02',
      allocatedBudgetInr: 115000,
      updatedAt: '2026-11-29T10:00:00Z',
    },
    C08: {
      campaignId: 'C08',
      isCustom: true,
      campaignName: 'Planned Campus Hackathon',
      channel: 'campus_events',
      allocatedBudgetInr: 25000,
      actualSpendInr: 5000,
      uniqueVerifiedAttendees: 0,
      updatedAt: '2026-11-29T10:00:00Z',
    },
  };
  const analytics = computeGrowthAnalytics(dataset, {
    snapshotDate: '2025-04-20',
    campaignFilter: 'ALL',
    scenarioOverrides: overrides,
    forecast: DEFAULT_FORECAST_SETTINGS,
  });

  // Approved budget: 300k + 20k (C02) + 25k (C08) = 345,000; Spend: 274k + 5k = 279,000; Remaining: 66,000
  assert.equal(analytics.kpis.approvedBudgetInr, 345000);
  assert.equal(analytics.kpis.marketingExpenditureInr, 279000);
  assert.equal(analytics.kpis.remainingBudgetInr, 66000);

  const ctx = buildAnalystContext(analytics, DEFAULT_FORECAST_SETTINGS, buildDefaultStarterTasks('2026-11-29'), dataset.meta);
  const ranked = ctx.campaignsRankedByCostPerAttendee as Array<{ campaignId: string; rank: number | null }>;
  const c08 = ranked.find((c) => c.campaignId === 'C08');
  assert.ok(c08, 'Custom 0-attendee campaign must still appear in AI analyst context');
  assert.equal(c08.rank, null);
});

