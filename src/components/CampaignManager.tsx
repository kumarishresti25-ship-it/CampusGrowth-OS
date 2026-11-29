import React, { useState } from 'react';
import { Plus, Pencil, Pause, Play, RotateCcw, ArrowLeftRight, X } from 'lucide-react';
import type {
  CampaignScenarioOverride,
  CampaignStatus,
  ComputedCampaignMetrics,
} from '../types/growth';
import { formatINR, formatNumber, formatPct } from '../utils/analyticsEngine';
import { TEAM_OWNERS } from '../utils/seedData';

interface CampaignManagerProps {
  campaigns: ComputedCampaignMetrics[];
  unattributedRow: {
    identifiedExternal: number;
    uniqueVerifiedAttendees: number;
    note: string;
  };
  onSaveOverride: (override: CampaignScenarioOverride) => void;
  onRevertCampaign: (campaignId: string) => void;
  onDeleteCustomCampaign: (campaignId: string) => void;
  onResetAllOverrides: () => void;
}

interface CampaignFormState {
  campaignId: string;
  isCustom: boolean;
  campaignName: string;
  channel: string;
  targetAudience: string;
  objective: string;
  ownerName: string;
  status: CampaignStatus;
  allocatedBudgetInr: number;
  actualSpendInr: number;
  impressions: number;
  clicks: number;
  landingSessions: number;
  registrationStarts: number;
  identifiedExternal: number;
  externalRegistrations: number;
  confirmedRegistrations: number;
  uniqueVerifiedAttendees: number;
}

export const CampaignManager: React.FC<CampaignManagerProps> = ({
  campaigns,
  unattributedRow,
  onSaveOverride,
  onRevertCampaign,
  onDeleteCustomCampaign,
  onResetAllOverrides,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Paused' | 'Edited'>('ALL');
  const [editing, setEditing] = useState<CampaignFormState | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(['C05', 'C02']);
  const [showCompare, setShowCompare] = useState(false);

  const filtered = campaigns.filter((c) => {
    if (statusFilter === 'Active' && c.status !== 'Active') return false;
    if (statusFilter === 'Paused' && c.status !== 'Paused') return false;
    if (statusFilter === 'Edited' && !c.isEdited) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.campaignName.toLowerCase().includes(q) ||
        c.campaignId.toLowerCase().includes(q) ||
        c.channel.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openEditModal = (c: ComputedCampaignMetrics) => {
    setEditing({
      campaignId: c.campaignId,
      isCustom: c.isCustom,
      campaignName: c.campaignName,
      channel: c.channel,
      targetAudience: c.targetAudience,
      objective: c.objective,
      ownerName: c.ownerName,
      status: c.status,
      allocatedBudgetInr: c.allocatedBudgetInr,
      actualSpendInr: c.actualSpendInr,
      impressions: c.impressions,
      clicks: c.clicks,
      landingSessions: c.landingSessions,
      registrationStarts: c.registrationStarts,
      identifiedExternal: c.identifiedExternal,
      externalRegistrations: c.externalRegistrations,
      confirmedRegistrations: c.confirmedRegistrations,
      uniqueVerifiedAttendees: c.uniqueVerifiedAttendees,
    });
  };

  const openCreateModal = () => {
    const maxNum = campaigns.reduce((max, c) => {
      const m = c.campaignId.match(/(\d+)$/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    const newId = `C${String(maxNum + 1).padStart(2, '0')}`;
    setEditing({
      campaignId: newId,
      isCustom: true,
      campaignName: '',
      channel: 'campus_events',
      targetAudience: 'Bengaluru engineering & management college students',
      objective: 'Drive incremental verified external attendance for CampusFest Bengaluru',
      ownerName: TEAM_OWNERS[0].name,
      status: 'Active',
      allocatedBudgetInr: 25000,
      actualSpendInr: 15000,
      impressions: 45000,
      clicks: 1800,
      landingSessions: 1400,
      registrationStarts: 320,
      identifiedExternal: 260,
      externalRegistrations: 210,
      confirmedRegistrations: 185,
      uniqueVerifiedAttendees: 150,
    });
  };

  const handleToggleStatus = (c: ComputedCampaignMetrics) => {
    const nextStatus: CampaignStatus = c.status === 'Active' ? 'Paused' : 'Active';
    onSaveOverride({
      campaignId: c.campaignId,
      isCustom: c.isCustom,
      campaignName: c.campaignName,
      channel: c.channel,
      targetAudience: c.targetAudience,
      objective: c.objective,
      ownerName: c.ownerName,
      ownerId: c.ownerId,
      status: nextStatus,
      allocatedBudgetInr: c.allocatedBudgetInr,
      actualSpendInr: c.actualSpendInr,
      impressions: c.impressions,
      clicks: c.clicks,
      landingSessions: c.landingSessions,
      registrationStarts: c.registrationStarts,
      identifiedExternal: c.identifiedExternal,
      externalRegistrations: c.externalRegistrations,
      confirmedRegistrations: c.confirmedRegistrations,
      uniqueVerifiedAttendees: c.uniqueVerifiedAttendees,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.campaignName.trim()) return;
    const ownerObj = TEAM_OWNERS.find((o) => o.name === editing.ownerName);
    onSaveOverride({
      campaignId: editing.campaignId,
      isCustom: editing.isCustom,
      campaignName: editing.campaignName.trim(),
      channel: editing.channel.trim() || 'custom',
      targetAudience: editing.targetAudience.trim(),
      objective: editing.objective.trim(),
      ownerName: editing.ownerName,
      ownerId: ownerObj?.id ?? 'T03',
      status: editing.status,
      allocatedBudgetInr: Math.max(0, Number(editing.allocatedBudgetInr) || 0),
      actualSpendInr: Number(editing.actualSpendInr) || 0,
      impressions: Math.max(0, Number(editing.impressions) || 0),
      clicks: Math.max(0, Number(editing.clicks) || 0),
      landingSessions: Math.max(0, Number(editing.landingSessions) || 0),
      registrationStarts: Math.max(0, Number(editing.registrationStarts) || 0),
      identifiedExternal: Math.max(0, Number(editing.identifiedExternal) || 0),
      externalRegistrations: Math.max(0, Number(editing.externalRegistrations) || 0),
      confirmedRegistrations: Math.max(0, Number(editing.confirmedRegistrations) || 0),
      uniqueVerifiedAttendees: Math.max(0, Number(editing.uniqueVerifiedAttendees) || 0),
      updatedAt: new Date().toISOString(),
    });
    setEditing(null);
  };

  const toggleCompare = (cid: string) => {
    setCompareIds((prev) => {
      if (prev.includes(cid)) return prev.filter((id) => id !== cid);
      if (prev.length >= 3) return [...prev.slice(1), cid];
      return [...prev, cid];
    });
  };

  const comparedCampaigns = campaigns.filter((c) => compareIds.includes(c.campaignId));
  const editedCount = campaigns.filter((c) => c.isEdited).length;

  return (
    <div className="space-y-6">
      {/* Top Action & Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search campaign, channel, or owner..."
              aria-label="Search campaigns"
              className="w-64 px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Filter campaigns by status">
              {(['ALL', 'Active', 'Paused', 'Edited'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? `All (${campaigns.length})` : st === 'Edited' ? `Edited (${editedCount})` : st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                showCompare
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Compare ({comparedCampaigns.length})
            </button>

            {editedCount > 0 && (
              <button
                type="button"
                onClick={onResetAllOverrides}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Scenario Edits
              </button>
            )}

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#0B192C] text-white hover:bg-[#132946] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Campaign
            </button>
          </div>
        </div>
        <p className="mt-2.5 text-xs text-slate-500">
          Edits are saved to Layer B (Editable Campaign Scenarios in localStorage) and immediately recalculate Overview KPIs, charts, and the AI Growth Analyst without overwriting Layer A historical source records.
        </p>
      </section>

      {/* Side-by-Side Campaign Comparison Panel */}
      {showCompare && (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Side-by-Side Campaign Comparison</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select up to 3 campaigns using the checkboxes in the table below to compare unit economics and funnel efficiency.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCompare(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Hide Comparison
            </button>
          </div>
          {comparedCampaigns.length < 2 ? (
            <p className="text-xs text-slate-500 py-4">Select at least 2 campaigns to compare.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-4 font-medium">Metric</th>
                    {comparedCampaigns.map((c) => (
                      <th key={c.campaignId} className="py-2 px-4 font-semibold text-slate-900 text-right">
                        {c.campaignName} ({c.campaignId})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {[
                    { label: 'Allocated Budget', fn: (c: ComputedCampaignMetrics) => formatINR(c.allocatedBudgetInr) },
                    { label: 'Actual Spend', fn: (c: ComputedCampaignMetrics) => formatINR(c.actualSpendInr) },
                    { label: 'Identified External People', fn: (c: ComputedCampaignMetrics) => formatNumber(c.identifiedExternal) },
                    { label: 'External Registrations', fn: (c: ComputedCampaignMetrics) => formatNumber(c.externalRegistrations) },
                    { label: 'Confirmed Registrations', fn: (c: ComputedCampaignMetrics) => formatNumber(c.confirmedRegistrations) },
                    { label: 'Unique Verified Attendees', fn: (c: ComputedCampaignMetrics) => formatNumber(c.uniqueVerifiedAttendees) },
                    { label: 'Cost per Unique Attendee', fn: (c: ComputedCampaignMetrics) => formatINR(c.costPerAttendeeInr, 2) },
                    { label: 'Cost per Registration', fn: (c: ComputedCampaignMetrics) => formatINR(c.costPerRegistrationInr, 2) },
                    { label: 'Identified → Reg Conversion', fn: (c: ComputedCampaignMetrics) => formatPct(c.regConversionPct) },
                    { label: 'Confirmed → Attendee Show-up', fn: (c: ComputedCampaignMetrics) => formatPct(c.showUpRatePct) },
                    { label: 'Reg → Attendee Conversion', fn: (c: ComputedCampaignMetrics) => formatPct(c.regToAttendeePct) },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-slate-50">
                      <td className="py-2 pr-4 text-slate-600 font-medium">{row.label}</td>
                      {comparedCampaigns.map((c) => (
                        <td key={c.campaignId} className="py-2 px-4 text-right font-mono text-slate-900">
                          {row.fn(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Full 15-Column Campaign Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 pl-3 pr-2 text-left font-medium w-8">
                  <span className="sr-only">Compare</span>
                </th>
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap sticky left-0 z-10 bg-slate-50 shadow-[1px_0_0_#E2E8F0]">
                  Campaign
                </th>
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Channel</th>
                <th className="py-2.5 px-3 text-left font-medium min-w-[180px]">Target Audience</th>
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Owner</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Budget</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Actual Spend</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Impressions</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Clicks</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Sessions</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Reg Starts</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Ext. Regs</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Confirmed</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Attendees</th>
                <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Cost / Att.</th>
                <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Status</th>
                <th className="py-2.5 pl-3 pr-4 text-right font-medium whitespace-nowrap sticky right-0 z-10 bg-slate-50 shadow-[-1px_0_0_#E2E8F0]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.campaignId} className="group hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 pl-3 pr-2">
                    <input
                      type="checkbox"
                      checked={compareIds.includes(c.campaignId)}
                      onChange={() => toggleCompare(c.campaignId)}
                      aria-label={`Select ${c.campaignName} for comparison`}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50 shadow-[1px_0_0_#E2E8F0]">
                    <div className="font-semibold text-slate-900">{c.campaignName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {c.campaignId}
                      {c.isEdited ? ' · Scenario edited' : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 font-mono whitespace-nowrap">{c.channel}</td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-[220px] truncate" title={c.targetAudience}>
                    {c.targetAudience}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{c.ownerName}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatINR(c.allocatedBudgetInr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {formatINR(c.actualSpendInr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(c.impressions)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(c.clicks)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(c.landingSessions)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatNumber(c.registrationStarts)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                    {formatNumber(c.externalRegistrations)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                    {formatNumber(c.confirmedRegistrations)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                    {formatNumber(c.uniqueVerifiedAttendees)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                      c.costPerAttendeeInr !== null && c.costPerAttendeeInr <= 100
                        ? 'text-emerald-700'
                        : c.costPerAttendeeInr !== null && c.costPerAttendeeInr >= 250
                          ? 'text-amber-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {formatINR(c.costPerAttendeeInr, 2)}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={`text-xs font-medium ${
                        c.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap sticky right-0 z-10 bg-white group-hover:bg-slate-50 shadow-[-1px_0_0_#E2E8F0]">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        aria-label={`Edit ${c.campaignName}`}
                        className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                        title="Edit budget, spend & metrics"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c)}
                        aria-label={c.status === 'Active' ? `Pause ${c.campaignName}` : `Activate ${c.campaignName}`}
                        className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                        title={c.status === 'Active' ? 'Pause campaign' : 'Activate campaign'}
                      >
                        {c.status === 'Active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      {c.isEdited && (
                        <button
                          type="button"
                          onClick={() =>
                            c.isCustom ? onDeleteCustomCampaign(c.campaignId) : onRevertCampaign(c.campaignId)
                          }
                          aria-label={c.isCustom ? `Delete ${c.campaignName}` : `Revert ${c.campaignName}`}
                          className="p-1.5 text-amber-700 hover:bg-amber-50 rounded transition-colors"
                          title={c.isCustom ? 'Delete custom campaign' : 'Revert to historical baseline'}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {/* Separated Unattributed Walk-in Row */}
              <tr className="bg-slate-50/70 border-t-2 border-slate-200 text-slate-600">
                <td className="py-2.5 pl-3 pr-2" />
                <td className="py-2.5 px-3 whitespace-nowrap sticky left-0 z-10 bg-slate-50 shadow-[1px_0_0_#E2E8F0]">
                  <div className="font-medium text-slate-800">Unattributed / Walk-ins</div>
                  <div className="text-[11px] text-slate-500 font-mono">Null campaign_id</div>
                </td>
                <td className="py-2.5 px-3 font-mono">walk_in</td>
                <td className="py-2.5 px-3 max-w-[220px] truncate" title={unattributedRow.note}>
                  Direct gate arrivals (empty campaign_id ≠ zero cost)
                </td>
                <td className="py-2.5 px-3">Dev Malhotra</td>
                <td className="py-2.5 px-3 text-right font-mono">—</td>
                <td className="py-2.5 px-3 text-right font-mono">₹0*</td>
                <td className="py-2.5 px-3 text-right font-mono">—</td>
                <td className="py-2.5 px-3 text-right font-mono">—</td>
                <td className="py-2.5 px-3 text-right font-mono">—</td>
                <td className="py-2.5 px-3 text-right font-mono">—</td>
                <td className="py-2.5 px-3 text-right font-mono">0</td>
                <td className="py-2.5 px-3 text-right font-mono">0</td>
                <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                  {formatNumber(unattributedRow.uniqueVerifiedAttendees)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono">N/A</td>
                <td className="py-2.5 px-3 text-slate-500">Tracked</td>
                <td className="py-2.5 pl-3 pr-4 text-right text-[11px] text-slate-400 sticky right-0 z-10 bg-slate-50 shadow-[-1px_0_0_#E2E8F0]">
                  Source baseline
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit / Create Campaign Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="campaign-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 id="campaign-modal-title" className="text-base font-semibold text-slate-900">
                  {editing.isCustom && !campaigns.some((c) => c.campaignId === editing.campaignId)
                    ? `Create Campaign (${editing.campaignId})`
                    : `Edit Campaign — ${editing.campaignName} (${editing.campaignId})`}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Live preview CPA:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {editing.uniqueVerifiedAttendees > 0
                      ? formatINR(editing.actualSpendInr / editing.uniqueVerifiedAttendees, 2)
                      : '—'}
                  </span>
                  {' · '}Budget used:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {editing.allocatedBudgetInr > 0
                      ? formatPct((editing.actualSpendInr / editing.allocatedBudgetInr) * 100)
                      : '—'}
                  </span>
                  {' · '}Remaining:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {formatINR(editing.allocatedBudgetInr - editing.actualSpendInr)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="camp-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Campaign Name
                  </label>
                  <input
                    id="camp-name"
                    type="text"
                    required
                    value={editing.campaignName}
                    onChange={(e) => setEditing({ ...editing, campaignName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="camp-channel" className="block text-xs font-medium text-slate-700 mb-1">
                    Channel
                  </label>
                  <input
                    id="camp-channel"
                    type="text"
                    required
                    value={editing.channel}
                    onChange={(e) => setEditing({ ...editing, channel: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="camp-owner" className="block text-xs font-medium text-slate-700 mb-1">
                    Owner
                  </label>
                  <select
                    id="camp-owner"
                    value={editing.ownerName}
                    onChange={(e) => setEditing({ ...editing, ownerName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {TEAM_OWNERS.map((o) => (
                      <option key={o.id} value={o.name}>
                        {o.name} ({o.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="camp-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Campaign Status
                  </label>
                  <select
                    id="camp-status"
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value as CampaignStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Active">Active</option>
                    <option value="Paused">Paused</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="camp-audience" className="block text-xs font-medium text-slate-700 mb-1">
                  Target Audience
                </label>
                <input
                  id="camp-audience"
                  type="text"
                  value={editing.targetAudience}
                  onChange={(e) => setEditing({ ...editing, targetAudience: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-800 mb-3">Budget, Spend & Performance Metrics</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="camp-budget" className="block text-xs text-slate-600 mb-1">
                      Allocated Budget (₹)
                    </label>
                    <input
                      id="camp-budget"
                      type="number"
                      min={0}
                      value={editing.allocatedBudgetInr}
                      onChange={(e) => setEditing({ ...editing, allocatedBudgetInr: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-spend" className="block text-xs text-slate-600 mb-1">
                      Actual Spend (₹)
                    </label>
                    <input
                      id="camp-spend"
                      type="number"
                      value={editing.actualSpendInr}
                      onChange={(e) => setEditing({ ...editing, actualSpendInr: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-attendees" className="block text-xs text-slate-600 mb-1">
                      Unique Verified Attendees
                    </label>
                    <input
                      id="camp-attendees"
                      type="number"
                      min={0}
                      value={editing.uniqueVerifiedAttendees}
                      onChange={(e) => setEditing({ ...editing, uniqueVerifiedAttendees: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-ext-regs" className="block text-xs text-slate-600 mb-1">
                      External Registrations
                    </label>
                    <input
                      id="camp-ext-regs"
                      type="number"
                      min={0}
                      value={editing.externalRegistrations}
                      onChange={(e) => setEditing({ ...editing, externalRegistrations: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-confirmed" className="block text-xs text-slate-600 mb-1">
                      Confirmed Registrations
                    </label>
                    <input
                      id="camp-confirmed"
                      type="number"
                      min={0}
                      value={editing.confirmedRegistrations}
                      onChange={(e) => setEditing({ ...editing, confirmedRegistrations: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-identified" className="block text-xs text-slate-600 mb-1">
                      Identified External People
                    </label>
                    <input
                      id="camp-identified"
                      type="number"
                      min={0}
                      value={editing.identifiedExternal}
                      onChange={(e) => setEditing({ ...editing, identifiedExternal: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-impressions" className="block text-xs text-slate-600 mb-1">
                      Impressions
                    </label>
                    <input
                      id="camp-impressions"
                      type="number"
                      min={0}
                      value={editing.impressions}
                      onChange={(e) => setEditing({ ...editing, impressions: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-clicks" className="block text-xs text-slate-600 mb-1">
                      Clicks
                    </label>
                    <input
                      id="camp-clicks"
                      type="number"
                      min={0}
                      value={editing.clicks}
                      onChange={(e) => setEditing({ ...editing, clicks: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-sessions" className="block text-xs text-slate-600 mb-1">
                      Landing Sessions
                    </label>
                    <input
                      id="camp-sessions"
                      type="number"
                      min={0}
                      value={editing.landingSessions}
                      onChange={(e) => setEditing({ ...editing, landingSessions: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="camp-rstarts" className="block text-xs text-slate-600 mb-1">
                      Registration Starts
                    </label>
                    <input
                      id="camp-rstarts"
                      type="number"
                      min={0}
                      value={editing.registrationStarts}
                      onChange={(e) => setEditing({ ...editing, registrationStarts: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#132946]"
                >
                  Save Scenario Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
