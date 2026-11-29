import type { ForecastSettings, GrowthTask } from '../types/growth';

// Default operational budget allocations across the 7 historical campaigns summing to ₹300,000
// (matching Targets.marketing_budget_inr in the revised plan).
// Note: The source workbook provides total approved marketing_budget_inr only, not per-campaign caps.
export const DEFAULT_CAMPAIGN_BUDGET_ALLOCATIONS: Record<string, number> = {
  C01: 45000, // Campus Ambassadors (hist net spend ₹42,000)
  C02: 95000, // Paid Social (hist net spend ₹93,000)
  C03: 60000, // Creator Partners (hist net spend ₹59,000)
  C04: 35000, // College Partnerships (hist net spend ₹31,000)
  C05: 25000, // Student Referrals (hist net spend ₹19,000)
  C06: 20000, // Organic Search (hist net spend ₹14,000)
  C07: 20000, // Community Groups (hist net spend ₹16,000)
};

export const DEFAULT_FORECAST_SETTINGS: ForecastSettings = {
  city: 'Bengaluru, India',
  eventFormat: 'Two-day college festival',
  baseAttendanceTarget: 2250,
  stretchAttendanceTarget: 2500,
  plannedBudgetInr: 300000,
  venueCapacityVerified: false,
  venueCapacityNote:
    'Venue capacity is not present in the source workbook and must be verified before making capacity commitments.',
  targetMode: 'base_forecast',
};

export const TEAM_OWNERS = [
  { id: 'T03', name: 'Meera Iyer' },
  { id: 'T04', name: 'Arjun Verma' },
  { id: 'T05', name: 'Nisha Rao' },
  { id: 'T06', name: 'Dev Malhotra' },
];

export function buildDefaultStarterTasks(referenceDateIso?: string): GrowthTask[] {
  const ref = referenceDateIso ? new Date(referenceDateIso) : new Date();
  const shift = (days: number) => {
    const d = new Date(ref.getTime() + days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      id: 'TSK-101',
      title: 'Audit Paid Social creative & retargeting drop-off',
      campaignId: 'C02',
      campaignName: 'Paid Social',
      owner: 'Arjun Verma',
      priority: 'High',
      startDate: shift(-10),
      dueDate: shift(-2), // Intentionally overdue for demo workflow
      status: 'In Progress',
      description:
        'Paid Social has ₹93,000 net spend for 340 verified attendees (₹273.53 CPA) and only 58.6% confirmed-to-attendee show-up rate. Review landing page friction and cap underperforming ad sets.',
      createdBy: 'Demo Starter',
      createdAt: shift(-10),
    },
    {
      id: 'TSK-102',
      title: 'Scale Student Referrals tiered reward sprint',
      campaignId: 'C05',
      campaignName: 'Student Referrals',
      owner: 'Dev Malhotra',
      priority: 'High',
      startDate: shift(-4),
      dueDate: shift(3),
      status: 'Todo',
      description:
        'Student Referrals delivered the lowest cost per attendee (₹69.09 across 275 verified external attendees on ₹19,000 spend) with 85.9% confirmed show-up rate. Reallocate surplus budget to expand peer referral waves.',
      createdBy: 'Demo Starter',
      createdAt: shift(-4),
    },
    {
      id: 'TSK-103',
      title: 'Re-negotiate Creator Partners deliverables or pause low-ROI slots',
      campaignId: 'C03',
      campaignName: 'Creator Partners',
      owner: 'Nisha Rao',
      priority: 'High',
      startDate: shift(-8),
      dueDate: shift(-1), // Intentionally overdue
      status: 'Blocked',
      description:
        'Creator Partners has the highest cost per attendee at ₹337.14 (₹59,000 net spend for 175 verified attendees, 60.3% confirmed show-up rate). Shift remaining commitments toward performance-tracked promo codes.',
      createdBy: 'Demo Starter',
      createdAt: shift(-8),
    },
    {
      id: 'TSK-104',
      title: 'Confirm Bengaluru college club group attendance rosters',
      campaignId: 'C04',
      campaignName: 'College Partnerships',
      owner: 'Meera Iyer',
      priority: 'Medium',
      startDate: shift(-2),
      dueDate: shift(5),
      status: 'In Progress',
      description:
        'College Partnerships achieved the highest show-up rate (91.7%: 385 attendees from 420 confirmed) at ₹80.52 CPA. Lock in club leads for Bengaluru campus clusters.',
      createdBy: 'Demo Starter',
      createdAt: shift(-2),
    },
    {
      id: 'TSK-105',
      title: 'Verify Bengaluru venue capacity & gate scanner throughput',
      campaignId: 'GENERAL',
      campaignName: 'General Operations',
      owner: 'Dev Malhotra',
      priority: 'High',
      startDate: shift(0),
      dueDate: shift(6),
      status: 'Todo',
      description:
        'Source dataset does not contain venue capacity. Confirm venue fire-safety ceiling for 2,250 base / 2,500 stretch attendees and reduce manual/pending check-in friction (30 pending unverified, 50 denied in baseline).',
      createdBy: 'Demo Starter',
      createdAt: shift(0),
    },
    {
      id: 'TSK-106',
      title: 'Send pre-event Day-1 reminder sequence (respecting 229 opt-outs)',
      campaignId: 'C01',
      campaignName: 'Campus Ambassadors',
      owner: 'Meera Iyer',
      priority: 'Medium',
      startDate: shift(-6),
      dueDate: shift(2),
      status: 'Completed',
      description:
        'Ensure reminder cadence lifts confirmed-to-attendee show-up while strictly suppressing all 229 opted-out contacts.',
      createdBy: 'Demo Starter',
      createdAt: shift(-6),
    },
  ];
}
