import * as XLSX from 'xlsx';
import type {
  CompactHistoricalDataset,
  CompactSheet,
  HistoricalDataset,
  EventRow,
  TargetRow,
  CampaignRow,
  DailyMarketingRow,
  PersonRow,
  EngagementRow,
  RegistrationRow,
  RegistrationHistoryRow,
  CheckInRow,
} from '../types/growth';

const REQUIRED_SHEETS = [
  'Event',
  'Targets',
  'Campaigns',
  'Daily Marketing',
  'People',
  'Interest and Engagement',
  'Registrations',
  'Registration History',
  'Check-ins',
] as const;

function expandSheet<T>(sheet: CompactSheet): T[] {
  const { columns, rows } = sheet;
  return rows.map((row) => {
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < columns.length; i++) {
      obj[columns[i]] = row[i] ?? null;
    }
    return obj as T;
  });
}

export function expandCompactDataset(compact: CompactHistoricalDataset): HistoricalDataset {
  return {
    meta: compact.meta,
    event: expandSheet<EventRow>(compact.sheets.Event),
    targets: expandSheet<TargetRow>(compact.sheets.Targets),
    campaigns: expandSheet<CampaignRow>(compact.sheets.Campaigns),
    dailyMarketing: expandSheet<DailyMarketingRow>(compact.sheets['Daily Marketing']),
    people: expandSheet<PersonRow>(compact.sheets.People),
    interestAndEngagement: expandSheet<EngagementRow>(compact.sheets['Interest and Engagement']),
    registrations: expandSheet<RegistrationRow>(compact.sheets.Registrations),
    registrationHistory: expandSheet<RegistrationHistoryRow>(compact.sheets['Registration History']),
    checkIns: expandSheet<CheckInRow>(compact.sheets['Check-ins']),
  };
}

function formatDateValue(val: unknown, includeTime: boolean): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const y = val.getFullYear();
    const m = pad(val.getMonth() + 1);
    const d = pad(val.getDate());
    if (!includeTime) return `${y}-${m}-${d}`;
    const hh = pad(val.getHours());
    const mm = pad(val.getMinutes());
    const ss = pad(val.getSeconds());
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const pad = (n: number) => String(n).padStart(2, '0');
      const base = `${parsed.y}-${pad(parsed.m)}-${pad(parsed.d)}`;
      if (!includeTime) return base;
      return `${base} ${pad(parsed.H)}:${pad(parsed.M)}:${pad(Math.floor(parsed.S))}`;
    }
  }
  const s = String(val).trim();
  // Normalize ISO strings like 2025-04-12T10:00:00+05:30 -> 2025-04-12 10:00:00
  const cleaned = s.replace('T', ' ').replace(/\+05:30$/, '').replace(/Z$/, '');
  return includeTime ? cleaned : cleaned.slice(0, 10);
}

function toNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined || val === '') return 0;
  const n = Number(String(val).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function toStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function toNullableStr(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function readSheetRows(wb: XLSX.WorkBook, sheetName: string): Record<string, unknown>[] {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    throw new Error(`Missing required worksheet "${sheetName}" in uploaded Excel workbook.`);
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: null,
    raw: true,
  });
  return rows.filter((r) =>
    Object.values(r).some((v) => v !== null && v !== undefined && String(v).trim() !== '')
  );
}

export function parseExcelWorkbook(buffer: ArrayBuffer, fileName: string): HistoricalDataset {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const missing = REQUIRED_SHEETS.filter((name) => !wb.SheetNames.includes(name));
  if (missing.length > 0) {
    throw new Error(
      `Workbook schema mismatch. Missing required worksheet(s): ${missing.join(', ')}. Expected sheets from Attendee Dataset.xlsx.`
    );
  }

  const eventRaw = readSheetRows(wb, 'Event');
  const targetsRaw = readSheetRows(wb, 'Targets');
  const campaignsRaw = readSheetRows(wb, 'Campaigns');
  const dailyRaw = readSheetRows(wb, 'Daily Marketing');
  const peopleRaw = readSheetRows(wb, 'People');
  const engagementRaw = readSheetRows(wb, 'Interest and Engagement');
  const regsRaw = readSheetRows(wb, 'Registrations');
  const regHistRaw = readSheetRows(wb, 'Registration History');
  const checkInsRaw = readSheetRows(wb, 'Check-ins');

  const event: EventRow[] = eventRaw.map((r) => ({
    event_name: toStr(r.event_name),
    history_start: formatDateValue(r.history_start, false),
    history_end: formatDateValue(r.history_end, false),
    event_starts_at: formatDateValue(r.event_starts_at, true),
    event_ends_at: formatDateValue(r.event_ends_at, true),
    timezone: toStr(r.timezone) || 'Asia/Kolkata',
    currency: toStr(r.currency) || 'INR',
    fictional: Boolean(r.fictional),
  }));

  const targets: TargetRow[] = targetsRaw.map((r) => ({
    effective_at: formatDateValue(r.effective_at, true),
    identified_external_people_goal: toNum(r.identified_external_people_goal),
    registration_goal: toNum(r.registration_goal),
    unique_external_visitors_goal: toNum(r.unique_external_visitors_goal),
    marketing_budget_inr: toNum(r.marketing_budget_inr),
    target_version: toStr(r.target_version),
  }));

  const campaigns: CampaignRow[] = campaignsRaw.map((r) => ({
    campaign_name: toStr(r.campaign_name),
    channel: toStr(r.channel),
    target_audience: toStr(r.target_audience),
    objective: toStr(r.objective),
    owner_name: toStr(r.owner_name),
    created_at: formatDateValue(r.created_at, true),
    planned_start_at: formatDateValue(r.planned_start_at, true),
    planned_end_at: formatDateValue(r.planned_end_at, true),
    campaign_id: toStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const dailyMarketing: DailyMarketingRow[] = dailyRaw.map((r) => ({
    campaign_name: toStr(r.campaign_name),
    owner_name: toStr(r.owner_name),
    activity_date: formatDateValue(r.activity_date, false),
    impressions: toNum(r.impressions),
    clicks: toNum(r.clicks),
    reported_reach: toNum(r.reported_reach),
    landing_page_sessions: toNum(r.landing_page_sessions),
    registration_starts: toNum(r.registration_starts),
    marketing_spend_inr: toNum(r.marketing_spend_inr),
    platform: toStr(r.platform),
    activity_id: toStr(r.activity_id),
    campaign_id: toStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const people: PersonRow[] = peopleRaw.map((r) => ({
    person_name: toStr(r.person_name),
    person_type: toStr(r.person_type),
    first_seen_at: formatDateValue(r.first_seen_at, true),
    first_touch_source: toStr(r.first_touch_source),
    first_campaign_name: toNullableStr(r.first_campaign_name),
    owner_name: toStr(r.owner_name),
    person_id: toStr(r.person_id),
    first_campaign_id: toNullableStr(r.first_campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const interestAndEngagement: EngagementRow[] = engagementRaw.map((r) => ({
    person_name: toStr(r.person_name),
    campaign_name: toStr(r.campaign_name),
    owner_name: toStr(r.owner_name),
    occurred_at: formatDateValue(r.occurred_at, true),
    event_type: toStr(r.event_type),
    detail: toStr(r.detail),
    interaction_id: toStr(r.interaction_id),
    person_id: toStr(r.person_id),
    campaign_id: toStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const registrations: RegistrationRow[] = regsRaw.map((r) => ({
    person_name: toStr(r.person_name),
    campaign_name: toStr(r.campaign_name),
    owner_name: toStr(r.owner_name),
    registered_at: formatDateValue(r.registered_at, true),
    registration_id: toStr(r.registration_id),
    person_id: toStr(r.person_id),
    campaign_id: toStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const registrationHistory: RegistrationHistoryRow[] = regHistRaw.map((r) => ({
    person_name: toStr(r.person_name),
    campaign_name: toStr(r.campaign_name),
    owner_name: toStr(r.owner_name),
    effective_at: formatDateValue(r.effective_at, true),
    status: toStr(r.status),
    history_id: toStr(r.history_id),
    registration_id: toStr(r.registration_id),
    person_id: toStr(r.person_id),
    campaign_id: toStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  const checkIns: CheckInRow[] = checkInsRaw.map((r) => ({
    person_name: toStr(r.person_name),
    campaign_name: toNullableStr(r.campaign_name),
    owner_name: toStr(r.owner_name),
    occurred_at: formatDateValue(r.occurred_at, true),
    result: toStr(r.result),
    verification: toStr(r.verification),
    source: toStr(r.source),
    event_id: toStr(r.event_id),
    person_id: toStr(r.person_id),
    registration_id: toNullableStr(r.registration_id),
    campaign_id: toNullableStr(r.campaign_id),
    owner_id: toStr(r.owner_id),
  }));

  if (campaigns.length === 0 || people.length === 0) {
    throw new Error('Uploaded workbook contains empty Campaigns or People worksheets.');
  }

  return {
    meta: {
      sourceName: fileName,
      importedAt: new Date().toISOString(),
      isBundledOriginal: false,
      sheetNames: wb.SheetNames,
    },
    event,
    targets,
    campaigns,
    dailyMarketing,
    people,
    interestAndEngagement,
    registrations,
    registrationHistory,
    checkIns,
  };
}
