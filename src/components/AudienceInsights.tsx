import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Info } from 'lucide-react';
import type { GrowthAnalyticsResult } from '../types/growth';
import { formatNumber, formatPct } from '../utils/analyticsEngine';

interface AudienceInsightsProps {
  analytics: GrowthAnalyticsResult;
}

const PIE_COLORS = ['#0B192C', '#1D4ED8', '#0F766E', '#D97706'];
const STATUS_COLORS: Record<string, string> = {
  confirmed: '#0F766E',
  cancelled: '#DC2626',
  waitlisted: '#D97706',
  interested: '#64748B',
};

export const AudienceInsights: React.FC<AudienceInsightsProps> = ({ analytics }) => {
  const { audience, campaigns, kpis } = analytics;
  const { checkInBreakdown, optOutSummary } = audience;

  const externalTotal = audience.byPersonType.find((t) => t.type === 'external')?.count ?? 0;
  const nonExternalTotal = audience.byPersonType
    .filter((t) => !t.isExternal)
    .reduce((s, t) => s + t.count, 0);

  const conversionByCampaign = campaigns.map((c) => ({
    name: c.campaignName.length > 14 ? `${c.campaignName.slice(0, 13)}…` : c.campaignName,
    'Identified → Reg %': c.regConversionPct,
    'Confirmed → Attendee %': c.showUpRatePct,
  }));

  return (
    <div className="space-y-6">
      {/* Strict Grounding Notice — Zero Fabricated Demographics */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-900">Source-Grounded Audience Scope: </span>
          All charts below reflect strictly the observed fields in <code className="font-mono text-slate-800">People</code>,{' '}
          <code className="font-mono text-slate-800">Interest and Engagement</code>,{' '}
          <code className="font-mono text-slate-800">Registration History</code>, and{' '}
          <code className="font-mono text-slate-800">Check-ins</code>. Demographic fields (age, gender, college name, city, academic branch) are not present in the source workbook and are intentionally omitted.
        </div>
      </section>

      {/* Top Row: External vs Non-External + Audience Categories (ID Series) + Registration Status */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* External vs Internal / Staff / Test */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">External vs. Internal People</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Attendee KPIs strictly filter <code className="font-mono">person_type = external</code>
          </p>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-xs text-slate-500">External People</div>
              <div className="mt-1 text-xl font-mono font-semibold text-emerald-700 tabular-nums">
                {formatNumber(externalTotal)}
              </div>
              <div className="text-[11px] text-slate-500">Included in KPIs</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <div className="text-xs text-slate-500">Internal / Staff / Test</div>
              <div className="mt-1 text-xl font-mono font-semibold text-slate-700 tabular-nums">
                {formatNumber(nonExternalTotal)}
              </div>
              <div className="text-[11px] text-slate-500">Excluded from goals</div>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 text-left font-medium">person_type</th>
                <th className="py-1.5 text-right font-medium">Distinct IDs</th>
                <th className="py-1.5 text-right font-medium">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {audience.byPersonType.map((row) => (
                <tr key={row.type}>
                  <td className="py-2 font-mono text-slate-800">{row.type}</td>
                  <td className="py-2 text-right font-mono font-medium text-slate-900">
                    {formatNumber(row.count)}
                  </td>
                  <td className="py-2 text-right font-mono text-slate-600">{formatPct(row.pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Audience Categories & First-Touch Sources */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Audience Sources & Categories</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Distribution by <code className="font-mono">first_touch_source</code> and entity ID series
          </p>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={audience.byFirstTouchSource}
                  dataKey="count"
                  nameKey="source"
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={68}
                  paddingAngle={2}
                >
                  {audience.byFirstTouchSource.map((entry, i) => (
                    <Cell key={entry.source} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: unknown) => formatNumber(Number(v))}
                  contentStyle={{ fontSize: '12px', borderRadius: '6px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
            {audience.byPersonPrefix.map((p) => (
              <div key={p.prefix} className="flex items-center justify-between">
                <span className="text-slate-600">{p.label}</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatNumber(p.count)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Registration Status Distribution */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Registration Status Distribution</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Latest valid status per <code className="font-mono">registration_id</code> at snapshot ({analytics.snapshotDate})
          </p>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={audience.registrationStatusesExternal}
                margin={{ top: 4, right: 8, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v: unknown) => [formatNumber(Number(v)), 'External Registrations']}
                  contentStyle={{ fontSize: '12px', borderRadius: '6px' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {audience.registrationStatusesExternal.map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? '#1D4ED8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <table className="mt-3 w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1 text-left font-medium">Status</th>
                <th className="py-1 text-right font-medium">External</th>
                <th className="py-1 text-right font-medium">Internal</th>
                <th className="py-1 text-right font-medium">Ext Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {audience.registrationStatusesAll.map((row) => {
                const extRow = audience.registrationStatusesExternal.find((r) => r.status === row.status);
                return (
                  <tr key={row.status}>
                    <td className="py-1.5 font-mono text-slate-800">{row.status}</td>
                    <td className="py-1.5 text-right font-mono font-medium text-slate-900">
                      {formatNumber(row.external)}
                    </td>
                    <td className="py-1.5 text-right font-mono text-slate-500">
                      {formatNumber(row.internal)}
                    </td>
                    <td className="py-1.5 text-right font-mono text-slate-600">
                      {formatPct(extRow?.pct ?? 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Row: Engagement Events + Attendance Conversion by Campaign */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Audience Engagement */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">Identified Audience Engagement</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Person-level events from <code className="font-mono">Interest and Engagement</code> (total actions vs. unique people)
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 text-left font-medium">Event Type</th>
                  <th className="py-2 text-right font-medium">Total Events</th>
                  <th className="py-2 text-right font-medium">Unique People</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {audience.engagementEvents.map((ev) => (
                  <tr key={ev.eventType} className="hover:bg-slate-50">
                    <td className="py-2">
                      <span className="font-medium text-slate-800">{ev.label}</span>
                      <span className="ml-2 text-[11px] font-mono text-slate-400">{ev.eventType}</span>
                    </td>
                    <td className="py-2 text-right font-mono text-slate-900">{formatNumber(ev.count)}</td>
                    <td className="py-2 text-right font-mono text-blue-700 font-medium">
                      {formatNumber(ev.uniquePeople)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-slate-500">Opted-Out People</div>
              <div className="font-mono font-semibold text-slate-900 text-sm tabular-nums mt-0.5">
                {formatNumber(optOutSummary.optedOutPeople)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Opted-Out Registered</div>
              <div className="font-mono font-semibold text-slate-900 text-sm tabular-nums mt-0.5">
                {formatNumber(optOutSummary.registeredAfterOrWithOptOut)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Opted-Out Attended</div>
              <div className="font-mono font-semibold text-emerald-700 text-sm tabular-nums mt-0.5">
                {formatNumber(optOutSummary.attendedWithOptOut)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Post-Opt-Out Emails</div>
              <div className="font-mono font-semibold text-emerald-700 text-sm tabular-nums mt-0.5">
                {formatNumber(optOutSummary.nurtureEmailsAfterOptOut)}
              </div>
            </div>
          </div>
        </div>

        {/* Attendance Conversion & Gate Verification Audit */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Attendance Conversion & Gate Verification</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Channel-level conversion rates and two-day gate check-in reconciliation
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={conversionByCampaign} margin={{ top: 4, right: 8, left: -12, bottom: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    formatter={(v: unknown) => `${Number(v).toFixed(1)}%`}
                    contentStyle={{ fontSize: '12px', borderRadius: '6px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="Identified → Reg %" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Confirmed → Attendee %" fill="#0F766E" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs tabular-nums">
            <div className="bg-slate-50 border border-slate-200/80 rounded p-2.5">
              <div className="text-slate-500">Day 1 / Day 2 / Both</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatNumber(checkInBreakdown.day1UniqueExternal)} / {formatNumber(checkInBreakdown.day2UniqueExternal)} /{' '}
                {formatNumber(checkInBreakdown.bothDaysUniqueExternal)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded p-2.5">
              <div className="text-slate-500">Scanner / Manual-only</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatNumber(checkInBreakdown.scannerUniqueExternal)} / {formatNumber(checkInBreakdown.manualOnlyUniqueExternal)}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded p-2.5">
              <div className="text-slate-500">Denied / Pending Excl.</div>
              <div className="font-mono font-semibold text-amber-700 mt-0.5">
                {formatNumber(checkInBreakdown.deniedUniqueExternal - checkInBreakdown.deniedThenAdmittedExternal)} net denied ·{' '}
                {formatNumber(checkInBreakdown.pendingUniqueExternal)} pending
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-500">
            Reconciliation: {formatNumber(checkInBreakdown.totalVerifiedExternalEvents)} deduplicated admitted+verified external check-in events collapse to{' '}
            <strong className="text-slate-800">{formatNumber(kpis.uniqueVerifiedAttendees)}</strong> unique external attendees ({formatNumber(checkInBreakdown.deniedThenAdmittedExternal)} attendees had an initial denied scan before verified admission).
          </p>
        </div>
      </section>
    </div>
  );
};
