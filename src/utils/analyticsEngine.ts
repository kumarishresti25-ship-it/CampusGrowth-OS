import type {
  AudienceInsightsData,
  CampaignScenarioOverride,
  ComputedCampaignMetrics,
  DedupAuditSummary,
  ForecastSettings,
  GrowthAnalyticsResult,
  GrowthTask,
  HistoricalDataset,
  TargetRow,
  TimelinePoint,
} from '../types/growth';
import { DEFAULT_CAMPAIGN_BUDGET_ALLOCATIONS } from './seedData';

function dedupByKey<T>(rows: T[], keyFn: (r: T) => string): { unique: T[]; dupesRemoved: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const r of rows) {
    const k = keyFn(r);
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(r);
    }
  }
  return { unique, dupesRemoved: rows.length - unique.length };
}

function endOfDayKey(dateYmd: string): string {
  return `${dateYmd} 23:59:59`;
}

function safeDivPct(num: number, den: number): number {
  if (!den || den <= 0) return 0;
  return Number(((num / den) * 100).toFixed(2));
}

function safeCpa(spend: number, count: number): number | null {
  if (!count || count <= 0) return null;
  return Number((spend / count).toFixed(2));
}

export function getActiveTargetForDate(targets: TargetRow[], snapshotDate: string): TargetRow {
  const cutoff = endOfDayKey(snapshotDate);
  const sorted = [...targets].sort((a, b) => a.effective_at.localeCompare(b.effective_at));
  const eligible = sorted.filter((t) => t.effective_at <= cutoff);
  if (eligible.length > 0) {
    return eligible[eligible.length - 1];
  }
  return (
    sorted[0] ?? {
      effective_at: '2025-01-15 09:00:00',
      identified_external_people_goal: 3200,
      registration_goal: 2800,
      unique_external_visitors_goal: 1800,
      marketing_budget_inr: 240000,
      target_version: 'Attendee launch plan',
    }
  );
}

export interface ComputeOptions {
  snapshotDate: string; // YYYY-MM-DD (inclusive end of day IST)
  campaignFilter: string; // 'ALL' or campaign_id
  scenarioOverrides: Record<string, CampaignScenarioOverride>;
  forecast: ForecastSettings;
}

export function computeGrowthAnalytics(
  dataset: HistoricalDataset,
  options: ComputeOptions
): GrowthAnalyticsResult {
  const { snapshotDate, campaignFilter, scenarioOverrides, forecast } = options;
  const cutoffTs = endOfDayKey(snapshotDate);

  // 1. Deduplicate tables by stable IDs (before filtering, per workbook Read Me rules)
  const dailyDedup = dedupByKey(dataset.dailyMarketing, (r) => r.activity_id);
  const regHistDedup = dedupByKey(dataset.registrationHistory, (r) => r.history_id);
  const checkInDedup = dedupByKey(dataset.checkIns, (r) => r.event_id);

  // 2. Build person lookup (all people in dataset for exact person_type resolution)
  const personById = new Map(dataset.people.map((p) => [p.person_id, p]));

  // Detect duplicate person_name collisions across distinct person_ids
  const nameCounts = new Map<string, number>();
  for (const p of dataset.people) {
    nameCounts.set(p.person_name, (nameCounts.get(p.person_name) ?? 0) + 1);
  }
  let duplicateNameCollisions = 0;
  for (const cnt of nameCounts.values()) {
    if (cnt > 1) duplicateNameCollisions++;
  }

  // 3. Apply snapshot cutoff <= snapshotDate (EOD IST)
  const dailyInWindow = dailyDedup.unique.filter((r) => r.activity_date <= snapshotDate);
  const peopleInWindow = dataset.people.filter((p) => p.first_seen_at <= cutoffTs);
  const engagementInWindow = dataset.interestAndEngagement.filter((e) => e.occurred_at <= cutoffTs);
  const regsInWindow = dataset.registrations.filter((r) => r.registered_at <= cutoffTs);
  const regHistInWindow = regHistDedup.unique.filter((h) => h.effective_at <= cutoffTs);
  const checkInsInWindow = checkInDedup.unique.filter((c) => c.occurred_at <= cutoffTs);

  // 4. Determine latest valid Registration History status per registration_id
  const latestHistByReg = new Map<string, { effective_at: string; history_id: string; status: string }>();
  for (const h of regHistInWindow) {
    const prev = latestHistByReg.get(h.registration_id);
    if (
      !prev ||
      h.effective_at > prev.effective_at ||
      (h.effective_at === prev.effective_at && h.history_id > prev.history_id)
    ) {
      latestHistByReg.set(h.registration_id, {
        effective_at: h.effective_at,
        history_id: h.history_id,
        status: h.status,
      });
    }
  }

  // 5. Active target version for snapshotDate
  const activeTargetVersion = getActiveTargetForDate(dataset.targets, snapshotDate);

  // 6. Aggregate historical metrics per campaign_id (strictly external people for attendee funnel!)
  const histByCampaign = new Map<
    string,
    {
      impressions: number;
      clicks: number;
      reportedReachRaw: number;
      landingSessions: number;
      registrationStarts: number;
      spendNet: number;
      spendDebits: number;
      spendCredits: number;
      identifiedExternalIds: Set<string>;
      externalRegIds: Set<string>;
      confirmedRegIds: Set<string>;
      cancelledRegIds: Set<string>;
      waitlistedRegIds: Set<string>;
      interestedRegIds: Set<string>;
      verifiedExternalAttendeeIds: Set<string>;
    }
  >();

  const ensureCamp = (cid: string) => {
    let bucket = histByCampaign.get(cid);
    if (!bucket) {
      bucket = {
        impressions: 0,
        clicks: 0,
        reportedReachRaw: 0,
        landingSessions: 0,
        registrationStarts: 0,
        spendNet: 0,
        spendDebits: 0,
        spendCredits: 0,
        identifiedExternalIds: new Set(),
        externalRegIds: new Set(),
        confirmedRegIds: new Set(),
        cancelledRegIds: new Set(),
        waitlistedRegIds: new Set(),
        interestedRegIds: new Set(),
        verifiedExternalAttendeeIds: new Set(),
      };
      histByCampaign.set(cid, bucket);
    }
    return bucket;
  };

  for (const c of dataset.campaigns) {
    ensureCamp(c.campaign_id);
  }

  // Daily marketing aggregates (deduplicated)
  for (const d of dailyInWindow) {
    const b = ensureCamp(d.campaign_id);
    b.impressions += d.impressions;
    b.clicks += d.clicks;
    b.reportedReachRaw += d.reported_reach;
    b.landingSessions += d.landing_page_sessions;
    b.registrationStarts += d.registration_starts;
    b.spendNet += d.marketing_spend_inr;
    if (d.marketing_spend_inr > 0) b.spendDebits += d.marketing_spend_inr;
    if (d.marketing_spend_inr < 0) b.spendCredits += d.marketing_spend_inr;
  }

  // Identified external people (attributed vs unattributed walk-ins)
  const unattributedExternalPeopleIds = new Set<string>();
  let nonExternalPeopleCount = 0;

  for (const p of peopleInWindow) {
    if (p.person_type !== 'external') {
      nonExternalPeopleCount++;
      continue;
    }
    if (p.first_campaign_id) {
      ensureCamp(p.first_campaign_id).identifiedExternalIds.add(p.person_id);
    } else {
      unattributedExternalPeopleIds.add(p.person_id);
    }
  }

  // Registrations (external only for external KPIs)
  for (const r of regsInWindow) {
    const person = personById.get(r.person_id);
    if (!person || person.person_type !== 'external') continue;
    const b = ensureCamp(r.campaign_id);
    b.externalRegIds.add(r.person_id);
    const st = latestHistByReg.get(r.registration_id)?.status ?? 'interested';
    if (st === 'confirmed') b.confirmedRegIds.add(r.person_id);
    else if (st === 'cancelled') b.cancelledRegIds.add(r.person_id);
    else if (st === 'waitlisted') b.waitlistedRegIds.add(r.person_id);
    else b.interestedRegIds.add(r.person_id);
  }

  // Check-ins: Unique Verified External Attendees (admitted + verified + external)
  const unattributedVerifiedAttendeeIds = new Set<string>();
  const allVerifiedExternalAttendeeIds = new Set<string>();
  const registeredVerifiedAttendeeIds = new Set<string>();
  const day1ExtIds = new Set<string>();
  const day2ExtIds = new Set<string>();
  const scannerExtIds = new Set<string>();
  const manualExtIds = new Set<string>();
  const deniedExtIds = new Set<string>();
  const pendingExtIds = new Set<string>();
  let totalVerifiedExternalEvents = 0;
  let nonExternalAdmissionsExcluded = 0;
  let deniedEventsExcluded = 0;
  let pendingUnverifiedExcluded = 0;

  const eventStartDate = dataset.event[0]?.event_starts_at.slice(0, 10) ?? '2025-04-12';
  const eventEndDate = dataset.event[0]?.event_ends_at.slice(0, 10) ?? '2025-04-13';

  for (const chk of checkInsInWindow) {
    const person = personById.get(chk.person_id);
    const isExternal = person?.person_type === 'external';

    if (chk.result === 'denied') {
      deniedEventsExcluded++;
      if (isExternal) deniedExtIds.add(chk.person_id);
      continue;
    }
    if (chk.result !== 'admitted' || chk.verification !== 'verified') {
      pendingUnverifiedExcluded++;
      if (isExternal && chk.result === 'pending') pendingExtIds.add(chk.person_id);
      continue;
    }
    if (!isExternal) {
      nonExternalAdmissionsExcluded++;
      continue;
    }

    totalVerifiedExternalEvents++;
    allVerifiedExternalAttendeeIds.add(chk.person_id);

    if (chk.registration_id) {
      registeredVerifiedAttendeeIds.add(chk.person_id);
    }
    if (chk.campaign_id) {
      ensureCamp(chk.campaign_id).verifiedExternalAttendeeIds.add(chk.person_id);
    } else {
      unattributedVerifiedAttendeeIds.add(chk.person_id);
    }

    const dPart = chk.occurred_at.slice(0, 10);
    if (dPart === eventStartDate) day1ExtIds.add(chk.person_id);
    if (dPart === eventEndDate) day2ExtIds.add(chk.person_id);
    if (chk.source === 'scanner') scannerExtIds.add(chk.person_id);
    if (chk.source === 'manual') manualExtIds.add(chk.person_id);
  }

  // 7. Assemble Campaign Metrics combining Layer A (historical) + Layer B (editable scenarios)
  const editedCampaignIds: string[] = [];
  const computedCampaigns: ComputedCampaignMetrics[] = [];

  // Scale default budget allocations if snapshotDate is in the launch plan period (₹240k vs ₹300k)
  const budgetScale = activeTargetVersion.marketing_budget_inr / 300000;

  for (const c of dataset.campaigns) {
    const b = ensureCamp(c.campaign_id);
    const ov = scenarioOverrides[c.campaign_id];
    const isEdited = Boolean(ov);
    if (isEdited) editedCampaignIds.push(c.campaign_id);

    const defaultAlloc = Math.round((DEFAULT_CAMPAIGN_BUDGET_ALLOCATIONS[c.campaign_id] ?? 25000) * budgetScale);
    const allocatedBudgetInr = ov?.allocatedBudgetInr ?? defaultAlloc;
    const actualSpendInr = ov?.actualSpendInr ?? b.spendNet;
    const impressions = ov?.impressions ?? b.impressions;
    const clicks = ov?.clicks ?? b.clicks;
    const landingSessions = ov?.landingSessions ?? b.landingSessions;
    const registrationStarts = ov?.registrationStarts ?? b.registrationStarts;
    const identifiedExternal = ov?.identifiedExternal ?? b.identifiedExternalIds.size;
    const externalRegistrations = ov?.externalRegistrations ?? b.externalRegIds.size;
    const confirmedRegistrations = ov?.confirmedRegistrations ?? b.confirmedRegIds.size;
    const uniqueVerifiedAttendees = ov?.uniqueVerifiedAttendees ?? b.verifiedExternalAttendeeIds.size;

    computedCampaigns.push({
      campaignId: c.campaign_id,
      campaignName: ov?.campaignName ?? c.campaign_name,
      channel: ov?.channel ?? c.channel,
      targetAudience: ov?.targetAudience ?? c.target_audience,
      objective: ov?.objective ?? c.objective,
      ownerName: ov?.ownerName ?? c.owner_name,
      ownerId: ov?.ownerId ?? c.owner_id,
      status: ov?.status ?? 'Active',
      isCustom: false,
      isEdited,
      allocatedBudgetInr,
      actualSpendInr,
      historicalSpendInr: b.spendNet,
      spendDebitsInr: b.spendDebits,
      spendCreditsInr: b.spendCredits,
      impressions,
      clicks,
      reportedReachRaw: b.reportedReachRaw,
      landingSessions,
      registrationStarts,
      identifiedExternal,
      externalRegistrations,
      confirmedRegistrations,
      cancelledRegistrations: b.cancelledRegIds.size,
      waitlistedRegistrations: b.waitlistedRegIds.size,
      interestedRegistrations: b.interestedRegIds.size,
      uniqueVerifiedAttendees,
      historicalUniqueAttendees: b.verifiedExternalAttendeeIds.size,
      ctrPct: safeDivPct(clicks, impressions),
      regConversionPct: safeDivPct(externalRegistrations, identifiedExternal),
      confirmRatePct: safeDivPct(confirmedRegistrations, externalRegistrations),
      showUpRatePct: safeDivPct(uniqueVerifiedAttendees, confirmedRegistrations),
      regToAttendeePct: safeDivPct(uniqueVerifiedAttendees, externalRegistrations),
      costPerAttendeeInr: safeCpa(actualSpendInr, uniqueVerifiedAttendees),
      costPerRegistrationInr: safeCpa(actualSpendInr, externalRegistrations),
      budgetUtilizationPct: safeDivPct(actualSpendInr, allocatedBudgetInr),
    });
  }

  // Append custom campaigns created by the user in Layer B
  for (const ov of Object.values(scenarioOverrides)) {
    if (!ov.isCustom) continue;
    editedCampaignIds.push(ov.campaignId);
    const allocatedBudgetInr = ov.allocatedBudgetInr ?? 20000;
    const actualSpendInr = ov.actualSpendInr ?? 0;
    const impressions = ov.impressions ?? 0;
    const clicks = ov.clicks ?? 0;
    const landingSessions = ov.landingSessions ?? 0;
    const registrationStarts = ov.registrationStarts ?? 0;
    const identifiedExternal = ov.identifiedExternal ?? 0;
    const externalRegistrations = ov.externalRegistrations ?? 0;
    const confirmedRegistrations = ov.confirmedRegistrations ?? 0;
    const uniqueVerifiedAttendees = ov.uniqueVerifiedAttendees ?? 0;

    computedCampaigns.push({
      campaignId: ov.campaignId,
      campaignName: ov.campaignName ?? 'Custom Campaign',
      channel: ov.channel ?? 'custom',
      targetAudience: ov.targetAudience ?? 'Custom target audience',
      objective: ov.objective ?? 'Incremental attendee growth test',
      ownerName: ov.ownerName ?? 'Meera Iyer',
      ownerId: ov.ownerId ?? 'T03',
      status: ov.status ?? 'Active',
      isCustom: true,
      isEdited: true,
      allocatedBudgetInr,
      actualSpendInr,
      historicalSpendInr: 0,
      spendDebitsInr: actualSpendInr,
      spendCreditsInr: 0,
      impressions,
      clicks,
      reportedReachRaw: 0,
      landingSessions,
      registrationStarts,
      identifiedExternal,
      externalRegistrations,
      confirmedRegistrations,
      cancelledRegistrations: 0,
      waitlistedRegistrations: 0,
      interestedRegistrations: 0,
      uniqueVerifiedAttendees,
      historicalUniqueAttendees: 0,
      ctrPct: safeDivPct(clicks, impressions),
      regConversionPct: safeDivPct(externalRegistrations, identifiedExternal),
      confirmRatePct: safeDivPct(confirmedRegistrations, externalRegistrations),
      showUpRatePct: safeDivPct(uniqueVerifiedAttendees, confirmedRegistrations),
      regToAttendeePct: safeDivPct(uniqueVerifiedAttendees, externalRegistrations),
      costPerAttendeeInr: safeCpa(actualSpendInr, uniqueVerifiedAttendees),
      costPerRegistrationInr: safeCpa(actualSpendInr, externalRegistrations),
      budgetUtilizationPct: safeDivPct(actualSpendInr, allocatedBudgetInr),
    });
  }

  // 8. Apply campaignFilter for Dashboard KPIs & Funnel
  const filteredCampaigns =
    campaignFilter === 'ALL'
      ? computedCampaigns
      : computedCampaigns.filter((c) => c.campaignId === campaignFilter);

  const includeUnattributed = campaignFilter === 'ALL';
  const unattributedIdentified = includeUnattributed ? unattributedExternalPeopleIds.size : 0;
  const unattributedAttendees = includeUnattributed ? unattributedVerifiedAttendeeIds.size : 0;

  const sumIdentifiedAttributed = filteredCampaigns.reduce((s, c) => s + c.identifiedExternal, 0);
  const totalIdentifiedExternal = sumIdentifiedAttributed + unattributedIdentified;
  const totalExternalRegs = filteredCampaigns.reduce((s, c) => s + c.externalRegistrations, 0);
  const totalConfirmedRegs = filteredCampaigns.reduce((s, c) => s + c.confirmedRegistrations, 0);
  const totalAttributedAttendees = filteredCampaigns.reduce((s, c) => s + c.uniqueVerifiedAttendees, 0);
  const totalUniqueAttendees = totalAttributedAttendees + unattributedAttendees;
  const totalSpend = filteredCampaigns.reduce((s, c) => s + c.actualSpendInr, 0);

  // Approved budget: if ALL campaigns and no budget overrides exist, equals exact Targets.marketing_budget_inr;
  // otherwise sum of active/filtered campaign allocations so budget edits reflect immediately!
  const hasAnyBudgetEdit = computedCampaigns.some((c) => c.isEdited);
  const totalBudget =
    campaignFilter === 'ALL' && !hasAnyBudgetEdit
      ? activeTargetVersion.marketing_budget_inr
      : filteredCampaigns.reduce((s, c) => s + c.allocatedBudgetInr, 0);

  const remainingBudgetInr = totalBudget - totalSpend;

  // Target mode resolution (Historical vs Bengaluru Base 2,250 vs Stretch 2,500)
  let activeTargetLabel = `${activeTargetVersion.target_version} (Historical)`;
  let activeTargetVisitors = activeTargetVersion.unique_external_visitors_goal;
  if (forecast.targetMode === 'base_forecast') {
    activeTargetLabel = 'Bengaluru Base Target (Forecast)';
    activeTargetVisitors = forecast.baseAttendanceTarget;
  } else if (forecast.targetMode === 'stretch_forecast') {
    activeTargetLabel = 'Bengaluru Stretch Target (Forecast)';
    activeTargetVisitors = forecast.stretchAttendanceTarget;
  }

  // 9. Complete Growth Funnel (clearly marking anonymous upper-funnel vs identified external person-level stages)
  const totalClicks = filteredCampaigns.reduce((s, c) => s + c.clicks, 0);
  const totalLandingSessions = filteredCampaigns.reduce((s, c) => s + c.landingSessions, 0);
  const totalRegStarts = filteredCampaigns.reduce((s, c) => s + c.registrationStarts, 0);

  const funnel = [
    {
      stage: 'Clicks (Anonymous)',
      count: totalClicks,
      conversionFromPrevPct: null,
      note: 'Anonymous daily reported clicks (not unique people).',
      isAnonymous: true,
    },
    {
      stage: 'Landing Sessions (Anonymous)',
      count: totalLandingSessions,
      conversionFromPrevPct: safeDivPct(totalLandingSessions, totalClicks),
      note: 'Anonymous daily sessions including repeat visits.',
      isAnonymous: true,
    },
    {
      stage: 'Registration Starts (Anonymous)',
      count: totalRegStarts,
      conversionFromPrevPct: safeDivPct(totalRegStarts, totalLandingSessions),
      note: 'Anonymous form starts across platforms.',
      isAnonymous: true,
    },
    {
      stage: 'Identified External People',
      count: totalIdentifiedExternal,
      conversionFromPrevPct: null,
      note: includeUnattributed
        ? `${sumIdentifiedAttributed.toLocaleString()} campaign-attributed + ${unattributedIdentified.toLocaleString()} walk-ins (unique person_id).`
        : 'Unique identified external person_id attributed to selected campaign.',
      isAnonymous: false,
    },
    {
      stage: 'External Registrations',
      count: totalExternalRegs,
      conversionFromPrevPct: safeDivPct(totalExternalRegs, totalIdentifiedExternal),
      note: 'Unique external people with a completed registration record.',
      isAnonymous: false,
    },
    {
      stage: 'Confirmed Registrations',
      count: totalConfirmedRegs,
      conversionFromPrevPct: safeDivPct(totalConfirmedRegs, totalExternalRegs),
      note: 'Latest valid Registration History status = confirmed at snapshot.',
      isAnonymous: false,
    },
    {
      stage: 'Unique Verified Attendees',
      count: totalUniqueAttendees,
      conversionFromPrevPct: safeDivPct(totalUniqueAttendees, totalConfirmedRegs),
      note: includeUnattributed
        ? `${totalAttributedAttendees.toLocaleString()} attributed + ${unattributedAttendees.toLocaleString()} walk-ins (admitted + verified + external).`
        : 'Distinct external person_id admitted & verified for selected campaign.',
      isAnonymous: false,
    },
  ];

  // 10. Historical Cumulative Timeline (weekly + key milestone dates up to snapshotDate)
  const timeline = buildTimeline(
    dataset,
    dailyDedup.unique,
    regHistDedup.unique,
    checkInDedup.unique,
    personById,
    snapshotDate,
    campaignFilter,
    forecast
  );

  // 11. Audience Insights (filtered by snapshotDate and optionally campaignFilter)
  const audience = buildAudienceInsights({
    peopleInWindow,
    engagementInWindow,
    regsInWindow,
    latestHistByReg,
    personById,
    campaignFilter,
    totalVerifiedExternalEvents,
    allVerifiedExternalAttendeeIds,
    registeredVerifiedAttendeeIds,
    unattributedVerifiedAttendeeIds,
    day1ExtIds,
    day2ExtIds,
    scannerExtIds,
    manualExtIds,
    deniedExtIds,
    pendingExtIds,
    checkInsInWindow,
  });

  const audit: DedupAuditSummary = {
    dailyMarketingRaw: dataset.dailyMarketing.length,
    dailyMarketingUnique: dailyDedup.unique.length,
    dailyMarketingDupesRemoved: dailyDedup.dupesRemoved,
    regHistoryRaw: dataset.registrationHistory.length,
    regHistoryUnique: regHistDedup.unique.length,
    regHistoryDupesRemoved: regHistDedup.dupesRemoved,
    checkInsRaw: dataset.checkIns.length,
    checkInsUnique: checkInDedup.unique.length,
    checkInsDupesRemoved: checkInDedup.dupesRemoved,
    duplicateNameCollisions,
    nonExternalPeopleExcluded: nonExternalPeopleCount,
    nonExternalAdmissionsExcluded,
    deniedEventsExcluded,
    pendingUnverifiedExcluded,
  };

  return {
    snapshotDate,
    activeTargetVersion,
    hasScenarioEdits: editedCampaignIds.length > 0,
    editedCampaignIds,
    selectedCampaignFilter: campaignFilter,
    kpis: {
      identifiedExternalPeople: totalIdentifiedExternal,
      externalRegistrations: totalExternalRegs,
      confirmedRegistrations: totalConfirmedRegs,
      uniqueVerifiedAttendees: totalUniqueAttendees,
      registeredAttendees: totalAttributedAttendees,
      unattributedWalkInAttendees: unattributedAttendees,
      regToAttendanceConversionPct: safeDivPct(totalAttributedAttendees, totalExternalRegs),
      confirmedToAttendancePct: safeDivPct(totalAttributedAttendees, totalConfirmedRegs),
      marketingExpenditureInr: totalSpend,
      approvedBudgetInr: totalBudget,
      remainingBudgetInr,
      costPerUniqueAttendeeInr: safeCpa(totalSpend, totalUniqueAttendees),
      costPerAttributedAttendeeInr: safeCpa(totalSpend, totalAttributedAttendees),
      historicalTargetVisitors: activeTargetVersion.unique_external_visitors_goal,
      historicalTargetAchievementPct: safeDivPct(
        totalUniqueAttendees,
        activeTargetVersion.unique_external_visitors_goal
      ),
      baseForecastAchievementPct: safeDivPct(totalUniqueAttendees, forecast.baseAttendanceTarget),
      stretchForecastAchievementPct: safeDivPct(totalUniqueAttendees, forecast.stretchAttendanceTarget),
      activeTargetLabel,
      activeTargetVisitors,
      activeTargetAchievementPct: safeDivPct(totalUniqueAttendees, activeTargetVisitors),
    },
    funnel,
    campaigns: computedCampaigns,
    unattributedRow: {
      identifiedExternal: unattributedExternalPeopleIds.size,
      uniqueVerifiedAttendees: unattributedVerifiedAttendeeIds.size,
      note: 'External walk-ins (W0001–W0125) admitted via manual check-in with null campaign_id and registration_id. Empty campaign_id does not prove zero acquisition cost.',
    },
    timeline,
    audience,
    audit,
  };
}

function buildTimeline(
  dataset: HistoricalDataset,
  dailyUnique: HistoricalDataset['dailyMarketing'],
  regHistUnique: HistoricalDataset['registrationHistory'],
  checkInUnique: HistoricalDataset['checkIns'],
  personById: Map<string, HistoricalDataset['people'][number]>,
  snapshotDate: string,
  campaignFilter: string,
  forecast: ForecastSettings
): TimelinePoint[] {
  const start = dataset.event[0]?.history_start ?? '2025-01-15';
  const checkpoints: string[] = [];

  // Weekly checkpoints + exact target revision date + event days + snapshotDate
  const cur = new Date(`${start}T00:00:00Z`);
  const end = new Date(`${snapshotDate}T00:00:00Z`);
  while (cur <= end) {
    checkpoints.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 7);
  }
  const keyDates = ['2025-03-14', '2025-03-15', '2025-04-11', '2025-04-12', '2025-04-13', snapshotDate];
  for (const kd of keyDates) {
    if (kd >= start && kd <= snapshotDate && !checkpoints.includes(kd)) {
      checkpoints.push(kd);
    }
  }
  checkpoints.sort();

  const matchesCamp = (cid: string | null) => campaignFilter === 'ALL' || cid === campaignFilter;

  const filteredPeople = dataset.people.filter(
    (p) => p.person_type === 'external' && matchesCamp(p.first_campaign_id)
  );
  const filteredRegs = dataset.registrations.filter((r) => {
    const p = personById.get(r.person_id);
    return p?.person_type === 'external' && matchesCamp(r.campaign_id);
  });
  const filteredHist = regHistUnique.filter((h) => {
    const p = personById.get(h.person_id);
    return p?.person_type === 'external' && matchesCamp(h.campaign_id);
  });
  const filteredCheckIns = checkInUnique.filter((c) => {
    const p = personById.get(c.person_id);
    return (
      p?.person_type === 'external' &&
      c.result === 'admitted' &&
      c.verification === 'verified' &&
      matchesCamp(c.campaign_id)
    );
  });
  const filteredDaily = dailyUnique.filter((d) => matchesCamp(d.campaign_id));

  return checkpoints.map((d) => {
    const cutoff = endOfDayKey(d);
    const tgt = getActiveTargetForDate(dataset.targets, d);

    let identifiedExternalCum = 0;
    for (const p of filteredPeople) {
      if (p.first_seen_at <= cutoff) identifiedExternalCum++;
    }

    let externalRegsCum = 0;
    for (const r of filteredRegs) {
      if (r.registered_at <= cutoff) externalRegsCum++;
    }

    // Latest status per registration up to cutoff
    const latest = new Map<string, { ts: string; id: string; st: string }>();
    for (const h of filteredHist) {
      if (h.effective_at > cutoff) continue;
      const prev = latest.get(h.registration_id);
      if (!prev || h.effective_at > prev.ts || (h.effective_at === prev.ts && h.history_id > prev.id)) {
        latest.set(h.registration_id, { ts: h.effective_at, id: h.history_id, st: h.status });
      }
    }
    let confirmedRegsCum = 0;
    for (const v of latest.values()) {
      if (v.st === 'confirmed') confirmedRegsCum++;
    }

    const attSet = new Set<string>();
    for (const c of filteredCheckIns) {
      if (c.occurred_at <= cutoff) attSet.add(c.person_id);
    }

    let netSpendCum = 0;
    for (const dm of filteredDaily) {
      if (dm.activity_date <= d) netSpendCum += dm.marketing_spend_inr;
    }

    return {
      date: d,
      identifiedExternalCum,
      externalRegsCum,
      confirmedRegsCum,
      uniqueAttendeesCum: attSet.size,
      netSpendCum,
      historicalTargetVisitors: tgt.unique_external_visitors_goal,
      historicalTargetRegs: tgt.registration_goal,
      forecastBaseTarget: forecast.baseAttendanceTarget,
      forecastStretchTarget: forecast.stretchAttendanceTarget,
    };
  });
}

function buildAudienceInsights(params: {
  peopleInWindow: HistoricalDataset['people'];
  engagementInWindow: HistoricalDataset['interestAndEngagement'];
  regsInWindow: HistoricalDataset['registrations'];
  latestHistByReg: Map<string, { effective_at: string; history_id: string; status: string }>;
  personById: Map<string, HistoricalDataset['people'][number]>;
  campaignFilter: string;
  totalVerifiedExternalEvents: number;
  allVerifiedExternalAttendeeIds: Set<string>;
  registeredVerifiedAttendeeIds: Set<string>;
  unattributedVerifiedAttendeeIds: Set<string>;
  day1ExtIds: Set<string>;
  day2ExtIds: Set<string>;
  scannerExtIds: Set<string>;
  manualExtIds: Set<string>;
  deniedExtIds: Set<string>;
  pendingExtIds: Set<string>;
  checkInsInWindow: HistoricalDataset['checkIns'];
}): AudienceInsightsData {
  const {
    peopleInWindow,
    engagementInWindow,
    regsInWindow,
    latestHistByReg,
    personById,
    campaignFilter,
    allVerifiedExternalAttendeeIds,
  } = params;

  const matchesCamp = (cid: string | null) => campaignFilter === 'ALL' || cid === campaignFilter;
  const scopedPeople = peopleInWindow.filter((p) => matchesCamp(p.first_campaign_id));
  const scopedEngagement = engagementInWindow.filter((e) => matchesCamp(e.campaign_id));
  const scopedRegs = regsInWindow.filter((r) => matchesCamp(r.campaign_id));

  // Person Type
  const typeCounts = new Map<string, number>();
  for (const p of scopedPeople) {
    typeCounts.set(p.person_type, (typeCounts.get(p.person_type) ?? 0) + 1);
  }
  const totalP = scopedPeople.length || 1;
  const byPersonType = Array.from(typeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({
      type,
      count,
      pct: safeDivPct(count, totalP),
      isExternal: type === 'external',
    }));

  // First touch source
  const sourceCounts = new Map<string, number>();
  for (const p of scopedPeople) {
    sourceCounts.set(p.first_touch_source, (sourceCounts.get(p.first_touch_source) ?? 0) + 1);
  }
  const byFirstTouchSource = Array.from(sourceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([source, count]) => ({
      source,
      count,
      pct: safeDivPct(count, totalP),
    }));

  // Prefix breakdown
  const prefixMeta: Record<string, string> = {
    E: 'External Registered (E-series)',
    L: 'External Unregistered Engaged (L-series)',
    W: 'External Walk-in (W-series)',
    N: 'Internal Registration (N-series)',
    S: 'Staff Event Access (S-series)',
    X: 'Test Event Access (X-series)',
  };
  const prefixCounts = new Map<string, number>();
  for (const p of scopedPeople) {
    const m = p.person_id.match(/^([A-Z]+)/);
    const pref = m ? m[1] : 'OTHER';
    prefixCounts.set(pref, (prefixCounts.get(pref) ?? 0) + 1);
  }
  const byPersonPrefix = Array.from(prefixCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([prefix, count]) => ({
      prefix,
      label: prefixMeta[prefix] ?? `Prefix ${prefix}`,
      count,
    }));

  // Registration status distribution (external vs internal)
  const extStatusMap = new Map<string, number>();
  const intStatusMap = new Map<string, number>();
  let totalExtRegs = 0;

  for (const r of scopedRegs) {
    const p = personById.get(r.person_id);
    const st = latestHistByReg.get(r.registration_id)?.status ?? 'interested';
    if (p?.person_type === 'external') {
      totalExtRegs++;
      extStatusMap.set(st, (extStatusMap.get(st) ?? 0) + 1);
    } else {
      intStatusMap.set(st, (intStatusMap.get(st) ?? 0) + 1);
    }
  }

  const statusesOrder = ['confirmed', 'cancelled', 'waitlisted', 'interested'];
  const registrationStatusesExternal = statusesOrder.map((st) => {
    const count = extStatusMap.get(st) ?? 0;
    return { status: st, count, pct: safeDivPct(count, totalExtRegs) };
  });
  const registrationStatusesAll = statusesOrder.map((st) => ({
    status: st,
    external: extStatusMap.get(st) ?? 0,
    internal: intStatusMap.get(st) ?? 0,
  }));

  // Engagement events
  const eventLabels: Record<string, string> = {
    page_visit: 'Page Visit',
    registration_start: 'Registration Start (Identified)',
    brochure_download: 'Brochure Download',
    nurture_email_sent: 'Nurture Email Sent',
    nurture_email_opened: 'Nurture Email Opened',
    nurture_email_clicked: 'Nurture Email Clicked',
    opted_out: 'Opted Out of Nurture',
    event_question_submitted: 'Event Question Submitted',
  };
  const engEventCounts = new Map<string, { count: number; people: Set<string> }>();
  const optOutTsByPerson = new Map<string, string>();
  for (const e of scopedEngagement) {
    const cur = engEventCounts.get(e.event_type) ?? { count: 0, people: new Set<string>() };
    cur.count++;
    cur.people.add(e.person_id);
    engEventCounts.set(e.event_type, cur);
    if (e.event_type === 'opted_out') {
      const prev = optOutTsByPerson.get(e.person_id);
      if (!prev || e.occurred_at < prev) optOutTsByPerson.set(e.person_id, e.occurred_at);
    }
  }

  let nurtureEmailsAfterOptOut = 0;
  for (const e of scopedEngagement) {
    if (e.event_type === 'nurture_email_sent') {
      const optTs = optOutTsByPerson.get(e.person_id);
      if (optTs && e.occurred_at > optTs) nurtureEmailsAfterOptOut++;
    }
  }
  const scopedRegPersonSet = new Set(scopedRegs.map((r) => r.person_id));
  let registeredAfterOrWithOptOut = 0;
  let attendedWithOptOut = 0;
  for (const pid of optOutTsByPerson.keys()) {
    if (scopedRegPersonSet.has(pid)) registeredAfterOrWithOptOut++;
    if (allVerifiedExternalAttendeeIds.has(pid)) attendedWithOptOut++;
  }

  const engagementEvents = Array.from(engEventCounts.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([eventType, info]) => ({
      eventType,
      label: eventLabels[eventType] ?? eventType,
      count: info.count,
      uniquePeople: info.people.size,
    }));

  // Intersections for check-in breakdown
  let bothDays = 0;
  for (const p of params.day1ExtIds) {
    if (params.day2ExtIds.has(p)) bothDays++;
  }
  let bothSources = 0;
  for (const p of params.scannerExtIds) {
    if (params.manualExtIds.has(p)) bothSources++;
  }
  let deniedThenAdmitted = 0;
  for (const p of params.deniedExtIds) {
    if (allVerifiedExternalAttendeeIds.has(p)) deniedThenAdmitted++;
  }

  return {
    byPersonType,
    byFirstTouchSource,
    byPersonPrefix,
    registrationStatusesExternal,
    registrationStatusesAll,
    engagementEvents,
    optOutSummary: {
      optedOutPeople: optOutTsByPerson.size,
      registeredAfterOrWithOptOut,
      attendedWithOptOut,
      nurtureEmailsAfterOptOut,
    },
    checkInBreakdown: {
      totalVerifiedExternalEvents: params.totalVerifiedExternalEvents,
      uniqueExternalAttendees: allVerifiedExternalAttendeeIds.size,
      registeredExternalAttendees: params.registeredVerifiedAttendeeIds.size,
      walkInExternalAttendees: params.unattributedVerifiedAttendeeIds.size,
      day1UniqueExternal: params.day1ExtIds.size,
      day2UniqueExternal: params.day2ExtIds.size,
      bothDaysUniqueExternal: bothDays,
      scannerUniqueExternal: params.scannerExtIds.size,
      manualUniqueExternal: params.manualExtIds.size,
      bothSourcesUniqueExternal: bothSources,
      manualOnlyUniqueExternal: params.manualExtIds.size - bothSources,
      deniedUniqueExternal: params.deniedExtIds.size,
      deniedThenAdmittedExternal: deniedThenAdmitted,
      pendingUniqueExternal: params.pendingExtIds.size,
    },
  };
}

export function getTaskDeadlineState(task: GrowthTask, todayIso?: string): 'overdue' | 'upcoming' | 'later' | 'completed' {
  if (task.status === 'Completed') return 'completed';
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  if (task.dueDate < today) return 'overdue';
  const todayMs = new Date(`${today}T00:00:00Z`).getTime();
  const dueMs = new Date(`${task.dueDate}T00:00:00Z`).getTime();
  const diffDays = Math.round((dueMs - todayMs) / 86400000);
  return diffDays <= 7 ? 'upcoming' : 'later';
}

export function buildAnalystContext(
  analytics: GrowthAnalyticsResult,
  forecast: ForecastSettings,
  tasks: GrowthTask[],
  datasetMeta: HistoricalDataset['meta']
): Record<string, unknown> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const overdueTasks = tasks.filter((t) => getTaskDeadlineState(t, todayIso) === 'overdue');
  const upcomingTasks = tasks.filter((t) => getTaskDeadlineState(t, todayIso) === 'upcoming');

  const rankedByCpa = [...analytics.campaigns].sort((a, b) => {
    const aVal = a.costPerAttendeeInr ?? Number.POSITIVE_INFINITY;
    const bVal = b.costPerAttendeeInr ?? Number.POSITIVE_INFINITY;
    return aVal - bVal;
  });

  let currentRank = 0;
  const campaignsForContext = rankedByCpa.map((c) => {
    const rank = c.costPerAttendeeInr !== null ? ++currentRank : null;
    return {
      rank,
      campaignId: c.campaignId,
      campaignName: c.campaignName,
      channel: c.channel,
      ownerName: c.ownerName,
      status: c.status,
      isCustomCampaign: c.isCustom,
      isEditedInScenario: c.isEdited,
      allocatedBudgetInr: c.allocatedBudgetInr,
      actualSpendInr: c.actualSpendInr,
      budgetUtilizationPct: c.budgetUtilizationPct,
      historicalSpendInr: c.historicalSpendInr,
      impressions: c.impressions,
      clicks: c.clicks,
      landingSessions: c.landingSessions,
      registrationStarts: c.registrationStarts,
      identifiedExternal: c.identifiedExternal,
      externalRegistrations: c.externalRegistrations,
      confirmedRegistrations: c.confirmedRegistrations,
      cancelledRegistrations: c.cancelledRegistrations,
      waitlistedRegistrations: c.waitlistedRegistrations,
      uniqueVerifiedAttendees: c.uniqueVerifiedAttendees,
      costPerAttendeeInr: c.costPerAttendeeInr,
      costPerRegistrationInr: c.costPerRegistrationInr,
      regConversionPct: c.regConversionPct,
      confirmRatePct: c.confirmRatePct,
      showUpRatePct: c.showUpRatePct,
      regToAttendeePct: c.regToAttendeePct,
      cpaFormula:
        c.uniqueVerifiedAttendees > 0
          ? `INR ${c.actualSpendInr} / ${c.uniqueVerifiedAttendees} attendees = INR ${c.costPerAttendeeInr}`
          : 'N/A (0 attendees)',
    };
  });

  return {
    product: 'CampusGrowth OS — CampusFest Attendee Growth Command Center',
    todayDate: todayIso,
    dataLayers: {
      layerA_originalSource: {
        sourceName: datasetMeta.sourceName,
        isBundledOriginal: datasetMeta.isBundledOriginal,
        snapshotDate: analytics.snapshotDate,
        historicalTargetPlan: analytics.activeTargetVersion.target_version,
        historicalTargetVisitors: analytics.activeTargetVersion.unique_external_visitors_goal,
        historicalTargetRegistrations: analytics.activeTargetVersion.registration_goal,
        historicalApprovedBudgetInr: analytics.activeTargetVersion.marketing_budget_inr,
      },
      layerB_scenarioEdits: {
        hasLiveEdits: analytics.hasScenarioEdits,
        editedCampaignIds: analytics.editedCampaignIds,
        note: analytics.hasScenarioEdits
          ? 'User has modified campaign scenarios. All KPI and campaign figures below reflect the LIVE edited state.'
          : 'No scenario overrides active; figures match deduplicated historical baseline at selected snapshot date.',
      },
      layerC_bengaluruForecast: {
        city: forecast.city,
        eventFormat: forecast.eventFormat,
        baseAttendanceTarget: forecast.baseAttendanceTarget,
        stretchAttendanceTarget: forecast.stretchAttendanceTarget,
        venueCapacityVerified: forecast.venueCapacityVerified,
        venueCapacityStatus: 'UNAVAILABLE IN SOURCE DATA — must be verified before making capacity claims.',
        targetModeSelectedInDashboard: forecast.targetMode,
      },
      layerD_tasks: {
        totalTasks: tasks.length,
        overdueCount: overdueTasks.length,
        upcomingNext7DaysCount: upcomingTasks.length,
        overdueTasks: overdueTasks.map((t) => ({
          id: t.id,
          title: t.title,
          campaignName: t.campaignName,
          owner: t.owner,
          priority: t.priority,
          dueDate: t.dueDate,
          status: t.status,
        })),
        allTasks: tasks.map((t) => ({
          id: t.id,
          title: t.title,
          campaignId: t.campaignId,
          campaignName: t.campaignName,
          owner: t.owner,
          priority: t.priority,
          startDate: t.startDate,
          dueDate: t.dueDate,
          status: t.status,
        })),
      },
    },
    currentKPIs: {
      ...analytics.kpis,
      gapToBaseForecast2250: forecast.baseAttendanceTarget - analytics.kpis.uniqueVerifiedAttendees,
      gapToStretchForecast2500: forecast.stretchAttendanceTarget - analytics.kpis.uniqueVerifiedAttendees,
      gapToHistoricalTarget:
        analytics.activeTargetVersion.unique_external_visitors_goal - analytics.kpis.uniqueVerifiedAttendees,
    },
    unattributedWalkIns: analytics.unattributedRow,
    funnel: analytics.funnel,
    campaignsRankedByCostPerAttendee: campaignsForContext,
    audienceSummary: {
      personTypes: analytics.audience.byPersonType,
      firstTouchSources: analytics.audience.byFirstTouchSource,
      externalRegistrationStatuses: analytics.audience.registrationStatusesExternal,
      optOutSummary: analytics.audience.optOutSummary,
      checkInBreakdown: analytics.audience.checkInBreakdown,
    },
    dataValidationAudit: analytics.audit,
    explicitlyUnavailableData: [
      'Venue capacity / maximum occupancy (NOT in source workbook; must be verified before making capacity claims)',
      'Ticket pricing, pass tiers, or ticket revenue',
      'Student demographics (age, gender, college name, city, academic year/major)',
      'Per-campaign historical budget caps (source workbook only supplies total marketing_budget_inr in Targets; per-campaign budgets in Campaign Manager are editable operational allocations)',
      'Marginal/diminishing return curves or saturation ceilings per channel',
      'Daily Marketing logs on event days April 12–13 (logs stop on April 11 despite planned_end_at April 13)',
      'Post-event attendee satisfaction/NPS surveys',
    ],
  };
}

export function formatINR(amount: number | null | undefined, decimals = 0): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  return `${sign}₹${abs.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return n.toLocaleString('en-IN');
}

export function formatPct(n: number | null | undefined, decimals = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return `${n.toFixed(decimals)}%`;
}
