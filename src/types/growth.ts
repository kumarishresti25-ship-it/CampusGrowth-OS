// Exact schemas matching Attendee Dataset.xlsx

export interface EventRow {
  event_name: string;
  history_start: string; // YYYY-MM-DD
  history_end: string; // YYYY-MM-DD
  event_starts_at: string; // YYYY-MM-DD HH:MM:SS
  event_ends_at: string; // YYYY-MM-DD HH:MM:SS
  timezone: string;
  currency: string;
  fictional: boolean;
}

export interface TargetRow {
  effective_at: string;
  identified_external_people_goal: number;
  registration_goal: number;
  unique_external_visitors_goal: number;
  marketing_budget_inr: number;
  target_version: string;
}

export interface CampaignRow {
  campaign_name: string;
  channel: string;
  target_audience: string;
  objective: string;
  owner_name: string;
  created_at: string;
  planned_start_at: string;
  planned_end_at: string;
  campaign_id: string;
  owner_id: string;
}

export interface DailyMarketingRow {
  campaign_name: string;
  owner_name: string;
  activity_date: string; // YYYY-MM-DD
  impressions: number;
  clicks: number;
  reported_reach: number;
  landing_page_sessions: number;
  registration_starts: number;
  marketing_spend_inr: number;
  platform: string;
  activity_id: string;
  campaign_id: string;
  owner_id: string;
}

export interface PersonRow {
  person_name: string;
  person_type: 'external' | 'internal' | 'staff' | 'test' | string;
  first_seen_at: string;
  first_touch_source: 'campaign' | 'walk_in' | 'internal_registration' | 'event_access' | string;
  first_campaign_name: string | null;
  owner_name: string;
  person_id: string;
  first_campaign_id: string | null;
  owner_id: string;
}

export interface EngagementRow {
  person_name: string;
  campaign_name: string;
  owner_name: string;
  occurred_at: string;
  event_type:
    | 'page_visit'
    | 'brochure_download'
    | 'registration_start'
    | 'event_question_submitted'
    | 'nurture_email_sent'
    | 'nurture_email_opened'
    | 'nurture_email_clicked'
    | 'opted_out'
    | string;
  detail: string;
  interaction_id: string;
  person_id: string;
  campaign_id: string;
  owner_id: string;
}

export interface RegistrationRow {
  person_name: string;
  campaign_name: string;
  owner_name: string;
  registered_at: string;
  registration_id: string;
  person_id: string;
  campaign_id: string;
  owner_id: string;
}

export interface RegistrationHistoryRow {
  person_name: string;
  campaign_name: string;
  owner_name: string;
  effective_at: string;
  status: 'interested' | 'confirmed' | 'cancelled' | 'waitlisted' | string;
  history_id: string;
  registration_id: string;
  person_id: string;
  campaign_id: string;
  owner_id: string;
}

export interface CheckInRow {
  person_name: string;
  campaign_name: string | null;
  owner_name: string;
  occurred_at: string;
  result: 'admitted' | 'denied' | 'pending' | string;
  verification: 'verified' | 'unverified' | string;
  source: 'scanner' | 'manual' | string;
  event_id: string;
  person_id: string;
  registration_id: string | null;
  campaign_id: string | null;
  owner_id: string;
}

export interface CompactSheet {
  columns: string[];
  rows: (string | number | boolean | null)[][];
}

export interface CompactHistoricalDataset {
  meta: {
    sourceName: string;
    importedAt: string;
    isBundledOriginal: boolean;
    sheetNames: string[];
  };
  sheets: {
    Event: CompactSheet;
    Targets: CompactSheet;
    Campaigns: CompactSheet;
    'Daily Marketing': CompactSheet;
    People: CompactSheet;
    'Interest and Engagement': CompactSheet;
    Registrations: CompactSheet;
    'Registration History': CompactSheet;
    'Check-ins': CompactSheet;
  };
}

// Layer A: Normalized Original Historical Dataset (Immutable baseline)
export interface HistoricalDataset {
  meta: {
    sourceName: string;
    importedAt: string;
    isBundledOriginal: boolean;
    sheetNames: string[];
  };
  event: EventRow[];
  targets: TargetRow[];
  campaigns: CampaignRow[];
  dailyMarketing: DailyMarketingRow[];
  people: PersonRow[];
  interestAndEngagement: EngagementRow[];
  registrations: RegistrationRow[];
  registrationHistory: RegistrationHistoryRow[];
  checkIns: CheckInRow[];
}

// Layer B: Editable Campaign Scenarios (stored in localStorage)
export type CampaignStatus = 'Active' | 'Paused';

export interface CampaignScenarioOverride {
  campaignId: string;
  isCustom?: boolean;
  campaignName?: string;
  channel?: string;
  targetAudience?: string;
  objective?: string;
  ownerName?: string;
  ownerId?: string;
  status?: CampaignStatus;
  allocatedBudgetInr?: number;
  actualSpendInr?: number;
  impressions?: number;
  clicks?: number;
  landingSessions?: number;
  registrationStarts?: number;
  identifiedExternal?: number;
  externalRegistrations?: number;
  confirmedRegistrations?: number;
  uniqueVerifiedAttendees?: number;
  updatedAt: string;
}

// Layer C: Future Campaign Forecasts (Bengaluru CampusFest)
export interface ForecastSettings {
  city: string;
  eventFormat: string;
  baseAttendanceTarget: number; // 2250
  stretchAttendanceTarget: number; // 2500
  plannedBudgetInr: number;
  venueCapacityVerified: boolean;
  venueCapacityNote: string;
  targetMode: 'historical' | 'base_forecast' | 'stretch_forecast';
}

// Layer D: Task and Execution Records (stored in localStorage)
export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Todo' | 'In Progress' | 'Blocked' | 'Completed';

export interface GrowthTask {
  id: string;
  title: string;
  campaignId: string;
  campaignName: string;
  owner: string;
  priority: TaskPriority;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  description: string;
  createdBy: 'User' | 'AI Analyst (Confirmed)' | 'Demo Starter';
  createdAt: string;
}

// Computed Campaign Performance Row
export interface ComputedCampaignMetrics {
  campaignId: string;
  campaignName: string;
  channel: string;
  targetAudience: string;
  objective: string;
  ownerName: string;
  ownerId: string;
  status: CampaignStatus;
  isCustom: boolean;
  isEdited: boolean;
  allocatedBudgetInr: number;
  actualSpendInr: number;
  historicalSpendInr: number;
  spendDebitsInr: number;
  spendCreditsInr: number;
  impressions: number;
  clicks: number;
  reportedReachRaw: number; // Explicitly labeled non-additive daily sum
  landingSessions: number;
  registrationStarts: number;
  identifiedExternal: number;
  externalRegistrations: number;
  confirmedRegistrations: number;
  cancelledRegistrations: number;
  waitlistedRegistrations: number;
  interestedRegistrations: number;
  uniqueVerifiedAttendees: number;
  historicalUniqueAttendees: number;
  ctrPct: number;
  regConversionPct: number; // externalRegs / identifiedExternal
  confirmRatePct: number; // confirmed / externalRegs
  showUpRatePct: number; // attendees / confirmed
  regToAttendeePct: number; // attendees / externalRegs
  costPerAttendeeInr: number | null;
  costPerRegistrationInr: number | null;
  budgetUtilizationPct: number;
}

export interface DedupAuditSummary {
  dailyMarketingRaw: number;
  dailyMarketingUnique: number;
  dailyMarketingDupesRemoved: number;
  regHistoryRaw: number;
  regHistoryUnique: number;
  regHistoryDupesRemoved: number;
  checkInsRaw: number;
  checkInsUnique: number;
  checkInsDupesRemoved: number;
  duplicateNameCollisions: number;
  nonExternalPeopleExcluded: number;
  nonExternalAdmissionsExcluded: number;
  deniedEventsExcluded: number;
  pendingUnverifiedExcluded: number;
}

export interface AudienceInsightsData {
  byPersonType: { type: string; count: number; pct: number; isExternal: boolean }[];
  byFirstTouchSource: { source: string; count: number; pct: number }[];
  byPersonPrefix: { prefix: string; label: string; count: number }[];
  registrationStatusesExternal: { status: string; count: number; pct: number }[];
  registrationStatusesAll: { status: string; external: number; internal: number }[];
  engagementEvents: { eventType: string; label: string; count: number; uniquePeople: number }[];
  optOutSummary: {
    optedOutPeople: number;
    registeredAfterOrWithOptOut: number;
    attendedWithOptOut: number;
    nurtureEmailsAfterOptOut: number;
  };
  checkInBreakdown: {
    totalVerifiedExternalEvents: number;
    uniqueExternalAttendees: number;
    registeredExternalAttendees: number;
    walkInExternalAttendees: number;
    day1UniqueExternal: number;
    day2UniqueExternal: number;
    bothDaysUniqueExternal: number;
    scannerUniqueExternal: number;
    manualUniqueExternal: number;
    bothSourcesUniqueExternal: number;
    manualOnlyUniqueExternal: number;
    deniedUniqueExternal: number;
    deniedThenAdmittedExternal: number;
    pendingUniqueExternal: number;
  };
}

export interface TimelinePoint {
  date: string;
  identifiedExternalCum: number;
  externalRegsCum: number;
  confirmedRegsCum: number;
  uniqueAttendeesCum: number;
  netSpendCum: number;
  historicalTargetVisitors: number;
  historicalTargetRegs: number;
  forecastBaseTarget: number;
  forecastStretchTarget: number;
}

export interface GrowthAnalyticsResult {
  snapshotDate: string;
  activeTargetVersion: TargetRow;
  hasScenarioEdits: boolean;
  editedCampaignIds: string[];
  selectedCampaignFilter: string; // 'ALL' or campaign_id
  kpis: {
    identifiedExternalPeople: number;
    externalRegistrations: number;
    confirmedRegistrations: number;
    uniqueVerifiedAttendees: number;
    registeredAttendees: number;
    unattributedWalkInAttendees: number;
    regToAttendanceConversionPct: number;
    confirmedToAttendancePct: number;
    marketingExpenditureInr: number;
    approvedBudgetInr: number;
    remainingBudgetInr: number;
    costPerUniqueAttendeeInr: number | null;
    costPerAttributedAttendeeInr: number | null;
    historicalTargetVisitors: number;
    historicalTargetAchievementPct: number;
    baseForecastAchievementPct: number;
    stretchForecastAchievementPct: number;
    activeTargetLabel: string;
    activeTargetVisitors: number;
    activeTargetAchievementPct: number;
  };
  funnel: {
    stage: string;
    count: number;
    conversionFromPrevPct: number | null;
    note: string;
    isAnonymous?: boolean;
  }[];
  campaigns: ComputedCampaignMetrics[];
  unattributedRow: {
    identifiedExternal: number;
    uniqueVerifiedAttendees: number;
    note: string;
  };
  timeline: TimelinePoint[];
  audience: AudienceInsightsData;
  audit: DedupAuditSummary;
}

// AI Analyst Types
export interface AnalystCitation {
  label: string;
  value: string;
  source: string;
}

export interface ProposedTaskDraft {
  title: string;
  campaignId: string;
  campaignName: string;
  owner: string;
  priority: TaskPriority;
  startDate: string;
  dueDate: string;
  description: string;
  rationale: string;
}

export interface AnalystMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: AnalystCitation[];
  dataWarnings?: string[];
  proposedTask?: ProposedTaskDraft | null;
  proposedTaskState?: 'pending' | 'confirmed' | 'dismissed';
  error?: boolean;
}

export type NavSection =
  | 'overview'
  | 'campaigns'
  | 'audience'
  | 'tasks'
  | 'analyst'
  | 'settings';
