import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ComposedChart,
  Line,
  ReferenceLine,
  Cell,
} from 'recharts';
import { Calendar, Filter, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import type { ForecastSettings, GrowthAnalyticsResult } from '../types/growth';
import { formatINR, formatNumber, formatPct } from '../utils/analyticsEngine';

interface OverviewDashboardProps {
  analytics: GrowthAnalyticsResult;
  forecast: ForecastSettings;
  snapshotDate: string;
  onSnapshotDateChange: (date: string) => void;
  campaignFilter: string;
  onCampaignFilterChange: (cid: string) => void;
  onTargetModeChange: (mode: ForecastSettings['targetMode']) => void;
  onNavigateToAnalyst: (presetQuestion?: string) => void;
  onNavigateToCampaigns: () => void;
}

const SNAPSHOT_PRESETS = [
  { label: 'Launch Plan (Mar 14)', date: '2025-03-14' },
  { label: 'Pre-Event (Apr 11)', date: '2025-04-11' },
  { label: 'Event Close (Apr 13)', date: '2025-04-13' },
  { label: 'Final Ledger (Apr 20)', date: '2025-04-20' },
];

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  analytics,
  forecast,
  snapshotDate,
  onSnapshotDateChange,
  campaignFilter,
  onCampaignFilterChange,
  onTargetModeChange,
  onNavigateToAnalyst,
  onNavigateToCampaigns,
}) => {
  const { kpis, campaigns, funnel, timeline, audit, activeTargetVersion, unattributedRow } = analytics;

  // Identify best and highest-CPA active campaigns for quick executive insight strip
  const rankedByCpa = [...campaigns]
    .filter((c) => c.costPerAttendeeInr !== null && c.uniqueVerifiedAttendees > 0)
    .sort((a, b) => (a.costPerAttendeeInr ?? 999999) - (b.costPerAttendeeInr ?? 999999));
  const bestCpaCampaign = rankedByCpa[0];
  const worstCpaCampaign = rankedByCpa[rankedByCpa.length - 1];

  const scopedCampaigns =
    campaignFilter === 'ALL' ? campaigns : campaigns.filter((c) => c.campaignId === campaignFilter);

  const campaignPerfData = scopedCampaigns.map((c) => ({
    name: c.campaignName.replace('Campus ', 'Campus ').replace(' Partnerships', ' Part.'),
    fullName: c.campaignName,
    Registrations: c.externalRegistrations,
    Confirmed: c.confirmedRegistrations,
    Attendees: c.uniqueVerifiedAttendees,
    cpa: c.costPerAttendeeInr ?? 0,
  }));

  const spendCompareData = scopedCampaigns.map((c) => ({
    name: c.campaignName.length > 14 ? `${c.campaignName.slice(0, 13)}…` : c.campaignName,
    fullName: c.campaignName,
    'Actual Spend (₹)': c.actualSpendInr,
    'Cost / Attendee (₹)': c.costPerAttendeeInr ?? 0,
  }));

  const budgetVsActualData = scopedCampaigns.map((c) => ({
    name: c.campaignName.length > 14 ? `${c.campaignName.slice(0, 13)}…` : c.campaignName,
    fullName: c.campaignName,
    'Allocated Budget': c.allocatedBudgetInr,
    'Actual Spend': c.actualSpendInr,
  }));

  const personFunnelData = funnel.filter((f) => !f.isAnonymous);
  const anonFunnelData = funnel.filter((f) => f.isAnonymous);

  const kpiCards = [
    {
      label: 'Identified External People',
      value: formatNumber(kpis.identifiedExternalPeople),
      sub:
        campaignFilter === 'ALL'
          ? `Includes ${formatNumber(unattributedRow.identifiedExternal)} walk-ins · Goal ${formatNumber(activeTargetVersion.identified_external_people_goal)}`
          : 'Campaign-attributed unique person_id',
      tone: 'neutral' as const,
    },
    {
      label: 'External Registrations',
      value: formatNumber(kpis.externalRegistrations),
      sub:
        campaignFilter === 'ALL'
          ? `${formatPct(kpis.identifiedExternalPeople ? (kpis.externalRegistrations / kpis.identifiedExternalPeople) * 100 : 0)} of identified · Hist goal ${formatNumber(activeTargetVersion.registration_goal)}`
          : `${formatPct(kpis.identifiedExternalPeople ? (kpis.externalRegistrations / kpis.identifiedExternalPeople) * 100 : 0)} of campaign identified external`,
      tone: 'neutral' as const,
    },
    {
      label: 'Confirmed Registrations',
      value: formatNumber(kpis.confirmedRegistrations),
      sub: `${formatPct(kpis.externalRegistrations ? (kpis.confirmedRegistrations / kpis.externalRegistrations) * 100 : 0)} latest valid status at snapshot`,
      tone: 'neutral' as const,
    },
    {
      label: 'Unique Verified Attendees',
      value: formatNumber(kpis.uniqueVerifiedAttendees),
      sub:
        campaignFilter === 'ALL'
          ? `${formatNumber(kpis.registeredAttendees)} registered + ${formatNumber(kpis.unattributedWalkInAttendees)} walk-ins`
          : 'Distinct external admitted + verified',
      tone: 'emerald' as const,
    },
    {
      label: 'Reg-to-Attendance Conv.',
      value: formatPct(kpis.regToAttendanceConversionPct),
      sub: `Confirmed show-up: ${formatPct(kpis.confirmedToAttendancePct)} (attributed)`,
      tone: 'blue' as const,
    },
    {
      label: 'Marketing Expenditure',
      value: formatINR(kpis.marketingExpenditureInr),
      sub: analytics.hasScenarioEdits
        ? 'Live edited scenario spend (whole INR)'
        : 'Net posted debits less vendor credits',
      tone: 'neutral' as const,
    },
    {
      label: 'Remaining Budget',
      value: formatINR(kpis.remainingBudgetInr),
      sub: `Approved pool: ${formatINR(kpis.approvedBudgetInr)} (${formatPct(kpis.approvedBudgetInr ? (kpis.marketingExpenditureInr / kpis.approvedBudgetInr) * 100 : 0)} used)`,
      tone: kpis.remainingBudgetInr < 0 ? ('danger' as const) : ('emerald' as const),
    },
    {
      label: 'Cost per Unique Attendee',
      value: formatINR(kpis.costPerUniqueAttendeeInr, 2),
      sub:
        campaignFilter === 'ALL' && kpis.costPerAttributedAttendeeInr !== null
          ? `Attributed-only CPA: ${formatINR(kpis.costPerAttributedAttendeeInr, 2)}`
          : 'Actual spend / verified attendees',
      tone: 'blue' as const,
    },
    {
      label: 'Attendance Target Achievement',
      value: formatPct(kpis.activeTargetAchievementPct),
      sub: `${formatNumber(kpis.uniqueVerifiedAttendees)} / ${formatNumber(kpis.activeTargetVisitors)} · ${kpis.activeTargetLabel}`,
      tone:
        kpis.activeTargetAchievementPct >= 100
          ? ('emerald' as const)
          : kpis.activeTargetAchievementPct >= 85
            ? ('blue' as const)
            : ('amber' as const),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Filter & Target Mode Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <label htmlFor="snapshot-date-input" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Snapshot Date (IST EOD)
              </label>
              <input
                id="snapshot-date-input"
                type="date"
                min="2025-01-15"
                max="2025-04-20"
                value={snapshotDate}
                onChange={(e) => e.target.value && onSnapshotDateChange(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
              {SNAPSHOT_PRESETS.map((p) => (
                <button
                  key={p.date}
                  type="button"
                  onClick={() => onSnapshotDateChange(p.date)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    snapshotDate === p.date
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <label htmlFor="overview-campaign-filter" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Campaign
              </label>
              <select
                id="overview-campaign-filter"
                value={campaignFilter}
                onChange={(e) => onCampaignFilterChange(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">All Campaigns + Walk-ins</option>
                {campaigns.map((c) => (
                  <option key={c.campaignId} value={c.campaignId}>
                    {c.campaignId} — {c.campaignName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Target comparison benchmark">
              <button
                type="button"
                onClick={() => onTargetModeChange('historical')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  forecast.targetMode === 'historical'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hist ({formatNumber(activeTargetVersion.unique_external_visitors_goal)})
              </button>
              <button
                type="button"
                onClick={() => onTargetModeChange('base_forecast')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  forecast.targetMode === 'base_forecast'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                BLR Base ({formatNumber(forecast.baseAttendanceTarget)})
              </button>
              <button
                type="button"
                onClick={() => onTargetModeChange('stretch_forecast')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  forecast.targetMode === 'stretch_forecast'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                BLR Stretch ({formatNumber(forecast.stretchAttendanceTarget)})
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Summary Banner: Best vs Highest-CPA Campaign + Bengaluru Forecast Disclosure */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">Most Cost-Efficient Channel</p>
            <p className="mt-1 text-base font-semibold text-slate-900">
              {bestCpaCampaign ? `${bestCpaCampaign.campaignName} (${bestCpaCampaign.campaignId})` : 'No attendance yet at snapshot'}
            </p>
            {bestCpaCampaign && (
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {formatINR(bestCpaCampaign.costPerAttendeeInr, 2)} / attendee · {formatNumber(bestCpaCampaign.uniqueVerifiedAttendees)} verified attendees on {formatINR(bestCpaCampaign.actualSpendInr)} spend ({formatPct(bestCpaCampaign.showUpRatePct)} confirmed show-up)
              </p>
            )}
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Top scale candidate</span>
            <button
              type="button"
              onClick={() =>
                onNavigateToAnalyst(
                  'Which campaign deserves more investment right now, and why? Show actual figures.'
                )
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              Ask AI Analyst <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-amber-700">Highest Acquisition Cost Channel</p>
            <p className="mt-1 text-base font-semibold text-slate-900">
              {worstCpaCampaign ? `${worstCpaCampaign.campaignName} (${worstCpaCampaign.campaignId})` : 'No attendance yet at snapshot'}
            </p>
            {worstCpaCampaign && (
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {formatINR(worstCpaCampaign.costPerAttendeeInr, 2)} / attendee · {formatNumber(worstCpaCampaign.uniqueVerifiedAttendees)} attendees on {formatINR(worstCpaCampaign.actualSpendInr)} spend ({formatPct(worstCpaCampaign.showUpRatePct)} show-up)
              </p>
            )}
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Audit & reallocation</span>
            <button
              type="button"
              onClick={onNavigateToCampaigns}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0"
            >
              Adjust in Campaign Manager <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Bengaluru Forecast Context (Layer C)</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              Base {formatNumber(forecast.baseAttendanceTarget)} · Stretch {formatNumber(forecast.stretchAttendanceTarget)} attendees
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Forecast targets for proposed Bengaluru two-day festival, not historical results. Venue capacity is absent from source data and must be verified before capacity claims.
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
            Gap to Base: {formatNumber(Math.max(0, forecast.baseAttendanceTarget - kpis.uniqueVerifiedAttendees))} · Gap to Stretch:{' '}
            {formatNumber(Math.max(0, forecast.stretchAttendanceTarget - kpis.uniqueVerifiedAttendees))}
          </div>
        </div>
      </section>

      {/* 9 KPI Cards Grid */}
      <section aria-label="Key Performance Indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
            >
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span
                  className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
                    card.tone === 'emerald'
                      ? 'text-emerald-700'
                      : card.tone === 'blue'
                        ? 'text-blue-700'
                        : card.tone === 'danger'
                          ? 'text-red-700'
                          : card.tone === 'amber'
                            ? 'text-amber-700'
                            : 'text-slate-900'
                  }`}
                >
                  {card.value}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">{card.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Chart Row 1: Complete Growth Funnel + Historical Performance vs Growth Targets */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Chart 1: Complete Growth Funnel */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Complete Growth Funnel</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Separated into anonymous daily activity (non-unique) vs. unique identified external people (<code className="font-mono text-slate-700">person_id</code>)
              </p>
            </div>
          </div>

          {/* Anonymous Upper-Funnel Strip */}
          <div className="mb-4 pb-4 border-b border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Upper Funnel — Anonymous Daily Aggregates (Not Globally Unique People)
            </p>
            <div className="grid grid-cols-3 gap-3">
              {anonFunnelData.map((stage) => (
                <div key={stage.stage} className="bg-slate-50 border border-slate-200/80 rounded-md p-3">
                  <div className="text-xs text-slate-500 truncate">{stage.stage.replace(' (Anonymous)', '')}</div>
                  <div className="mt-1 text-lg font-mono font-semibold text-slate-900 tabular-nums">
                    {formatNumber(stage.count)}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    {stage.conversionFromPrevPct !== null ? `${formatPct(stage.conversionFromPrevPct)} from prev` : 'Source: Daily Marketing'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Identified Person-Level Funnel Chart */}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={personFunnelData}
                layout="vertical"
                margin={{ top: 4, right: 32, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  dataKey="stage"
                  type="category"
                  width={158}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatNumber(Number(value)), 'Unique External People']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={28}>
                  {personFunnelData.map((entry, idx) => (
                    <Cell
                      key={entry.stage}
                      fill={
                        idx === 0
                          ? '#0B192C'
                          : idx === 1
                            ? '#1D4ED8'
                            : idx === 2
                              ? '#2563EB'
                              : '#0F766E'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Note: Daily platform <code className="font-mono text-slate-700">reported_reach</code> is never summed as unique people. Unattributed walk-ins ({formatNumber(unattributedRow.uniqueVerifiedAttendees)}) are tracked separately from campaign attribution.
          </p>
        </div>

        {/* Chart 2: Historical Performance vs Growth Targets */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Historical Performance vs. Growth Targets
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cumulative external progression vs. versioned historical visitor targets (1,800 → 2,200 on Mar 15) & Bengaluru forecast lines
            </p>
          </div>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={timeline} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 3800]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line
                  type="monotone"
                  dataKey="identifiedExternalCum"
                  name="Identified External"
                  stroke="#94A3B8"
                  strokeWidth={1.75}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="externalRegsCum"
                  name="External Registrations"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="confirmedRegsCum"
                  name="Confirmed Regs"
                  stroke="#0B192C"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="stepAfter"
                  dataKey="historicalTargetVisitors"
                  name="Hist. Visitor Target"
                  stroke="#D97706"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  dot={false}
                />
                <Bar
                  dataKey="uniqueAttendeesCum"
                  name="Unique Verified Attendees"
                  fill="#0F766E"
                  barSize={14}
                />
                <ReferenceLine
                  y={forecast.baseAttendanceTarget}
                  stroke="#16A34A"
                  strokeDasharray="3 3"
                  label={{
                    value: `BLR Base ${forecast.baseAttendanceTarget}`,
                    position: 'insideTopLeft',
                    fontSize: 10,
                    fill: '#15803D',
                  }}
                />
                <ReferenceLine
                  y={forecast.stretchAttendanceTarget}
                  stroke="#1E40AF"
                  strokeDasharray="3 3"
                  label={{
                    value: `BLR Stretch ${forecast.stretchAttendanceTarget}`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: '#1E40AF',
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Chart Row 2: Campaign-wise Performance, Spend vs CPA, Budget vs Actual */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Chart 3: Campaign-wise Performance */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Campaign-wise Performance</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            External registrations, confirmed registrations, and unique verified attendees
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignPerfData} margin={{ top: 8, right: 8, left: -12, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="Registrations" fill="#93C5FD" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Confirmed" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Attendees" fill="#0F766E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Campaign Spending Comparison & CPA */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Spending vs. Cost per Attendee</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Actual spend (left axis, ₹) overlaid with unit cost per verified attendee (right axis, ₹)
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={spendCompareData} margin={{ top: 8, right: 4, left: -6, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#0F766E' }}
                  tickFormatter={(v: number) => `₹${v}`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatINR(Number(value), String(name).includes('Cost') ? 2 : 0),
                    String(name),
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar yAxisId="left" dataKey="Actual Spend (₹)" fill="#0B192C" radius={[3, 3, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="Cost / Attendee (₹)"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0F766E' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 5: Budget versus Actual */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Budget vs. Actual Spend</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Operational campaign budget allocations (summing to approved pool) vs. actual net spend
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetVsActualData} margin={{ top: 8, right: 8, left: -6, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [formatINR(Number(value)), String(name)]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="Allocated Budget" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Actual Spend" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Traceability & Data Validation Footer Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-medium text-slate-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Deterministic Data Integrity Active</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            <span>
              Deduplicated: {audit.dailyMarketingDupesRemoved} daily · {audit.regHistoryDupesRemoved} reg history ·{' '}
              {audit.checkInsDupesRemoved} check-in retries
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span>
              Excluded non-external admissions: {audit.nonExternalAdmissionsExcluded} · Denied: {audit.deniedEventsExcluded} · Pending/unverified: {audit.pendingUnverifiedExcluded}
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span>Name collisions protected by person_id: {audit.duplicateNameCollisions}</span>
          </div>
        </div>
      </section>
    </div>
  );
};
