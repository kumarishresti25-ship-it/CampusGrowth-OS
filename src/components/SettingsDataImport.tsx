import React, { useRef, useState } from 'react';
import {
  Upload,
  RotateCcw,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Database,
  Layers,
} from 'lucide-react';
import type {
  CampaignScenarioOverride,
  ForecastSettings,
  GrowthAnalyticsResult,
  GrowthTask,
  HistoricalDataset,
} from '../types/growth';
import { parseExcelWorkbook } from '../utils/datasetLoader';
import { formatINR, formatNumber } from '../utils/analyticsEngine';

interface SettingsDataImportProps {
  dataset: HistoricalDataset;
  analytics: GrowthAnalyticsResult;
  scenarioOverrides: Record<string, CampaignScenarioOverride>;
  forecast: ForecastSettings;
  tasks: GrowthTask[];
  onImportExcelDataset: (dataset: HistoricalDataset) => Promise<void>;
  onRestoreOriginalDataset: () => Promise<void>;
  onResetScenarioOverrides: () => void;
  onUpdateForecast: (next: ForecastSettings) => void;
  onResetTasks: () => void;
  onImportJsonBackup: (backup: {
    scenarioOverrides?: Record<string, CampaignScenarioOverride>;
    forecast?: ForecastSettings;
    tasks?: GrowthTask[];
  }) => void;
}

export const SettingsDataImport: React.FC<SettingsDataImportProps> = ({
  dataset,
  analytics,
  scenarioOverrides,
  forecast,
  tasks,
  onImportExcelDataset,
  onRestoreOriginalDataset,
  onResetScenarioOverrides,
  onUpdateForecast,
  onResetTasks,
  onImportJsonBackup,
}) => {
  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [importing, setImporting] = useState(false);

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportStatus(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(buffer, file.name);
      await onImportExcelDataset(parsed);
      setImportStatus({
        type: 'success',
        text: `Imported "${file.name}" into IndexedDB (${parsed.campaigns.length} campaigns, ${parsed.people.length.toLocaleString()} people, ${parsed.checkIns.length.toLocaleString()} check-in records).`,
      });
    } catch (err: unknown) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to parse uploaded Excel workbook.',
      });
    } finally {
      setImporting(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleRestoreOriginal = async () => {
    setImporting(true);
    setImportStatus(null);
    try {
      await onRestoreOriginalDataset();
      setImportStatus({
        type: 'success',
        text: 'Restored original bundled historical dataset (Attendee Dataset.xlsx) and cleared uploaded workbook from IndexedDB.',
      });
    } catch (err: unknown) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to restore original dataset.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      product: 'CampusGrowth OS',
      layerA_meta: dataset.meta,
      layerB_scenarioOverrides: scenarioOverrides,
      layerC_forecast: forecast,
      layerD_tasks: tasks,
      verifiedSnapshotSummary: {
        snapshotDate: analytics.snapshotDate,
        kpis: analytics.kpis,
        audit: analytics.audit,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusgrowth-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      onImportJsonBackup({
        scenarioOverrides: parsed.layerB_scenarioOverrides,
        forecast: parsed.layerC_forecast,
        tasks: parsed.layerD_tasks,
      });
      setImportStatus({
        type: 'success',
        text: `Restored JSON backup from "${file.name}" (scenarios, forecasts, and tasks updated).`,
      });
    } catch {
      setImportStatus({
        type: 'error',
        text: 'Invalid JSON backup file. Please upload a backup exported from CampusGrowth OS.',
      });
    } finally {
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  const sheetSummary = [
    { name: 'Event', rows: dataset.event.length, key: 'event_name' },
    { name: 'Targets', rows: dataset.targets.length, key: 'effective_at' },
    { name: 'Campaigns', rows: dataset.campaigns.length, key: 'campaign_id' },
    { name: 'Daily Marketing', rows: dataset.dailyMarketing.length, key: `activity_id (${analytics.audit.dailyMarketingDupesRemoved} dupes deduped)` },
    {
      name: 'People',
      rows: dataset.people.length,
      key: `person_id (${analytics.audit.duplicateNameCollisions} name collisions protected)`,
    },
    { name: 'Interest and Engagement', rows: dataset.interestAndEngagement.length, key: 'interaction_id' },
    { name: 'Registrations', rows: dataset.registrations.length, key: 'registration_id' },
    { name: 'Registration History', rows: dataset.registrationHistory.length, key: `history_id (${analytics.audit.regHistoryDupesRemoved} dupes deduped)` },
    { name: 'Check-ins', rows: dataset.checkIns.length, key: `event_id (${analytics.audit.checkInsDupesRemoved} dupes deduped)` },
  ];

  return (
    <div className="space-y-6">
      {importStatus && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
            importStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {importStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{importStatus.text}</span>
        </div>
      )}

      {/* Excel Workbook Import & Restore */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Runtime Excel Workbook Import (Layer A — IndexedDB)
            </h2>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Upload an updated <code className="font-mono text-slate-800">Attendee Dataset.xlsx</code> workbook. SheetJS validates all 9 required worksheets and persists the normalized dataset in browser IndexedDB without losing the bundled original baseline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelFile}
              className="hidden"
              id="excel-upload-input"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => excelInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#132946] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {importing ? 'Processing Workbook...' : 'Import Excel (.xlsx)'}
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={handleRestoreOriginal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restore Original Data
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>
              Active Source: <strong className="text-slate-900">{dataset.meta.sourceName}</strong>
            </span>
          </div>
          <span className="font-mono text-slate-500">
            {dataset.meta.isBundledOriginal ? 'Bundled Original Asset' : 'Runtime IndexedDB Upload'} · Loaded{' '}
            {dataset.meta.importedAt.slice(0, 10)}
          </span>
        </div>

        {/* Exact Schema Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-600">
                <th className="py-2 px-3 text-left font-medium">Worksheet Name</th>
                <th className="py-2 px-3 text-right font-medium">Raw Rows Loaded</th>
                <th className="py-2 px-3 text-left font-medium">Primary Stable Key / Deduplication</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sheetSummary.map((s) => (
                <tr key={s.name}>
                  <td className="py-2 px-3 font-medium text-slate-900">{s.name}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-800">{formatNumber(s.rows)}</td>
                  <td className="py-2 px-3 font-mono text-slate-600">{s.key}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Four Separate Data Layers Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Layer C: Future Campaign Forecasts (Bengaluru) */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Layer C — Future Campaign Forecasts (Bengaluru)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Forecast planning targets strictly separated from Layer A historical CampusFest 2025 targets.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="forecast-city" className="block font-medium text-slate-700 mb-1">
                Proposed Festival City
              </label>
              <input
                id="forecast-city"
                type="text"
                value={forecast.city}
                onChange={(e) => onUpdateForecast({ ...forecast, city: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="forecast-budget" className="block font-medium text-slate-700 mb-1">
                Forecast Budget Pool (₹)
              </label>
              <input
                id="forecast-budget"
                type="number"
                min={0}
                value={forecast.plannedBudgetInr}
                onChange={(e) =>
                  onUpdateForecast({ ...forecast, plannedBudgetInr: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-md text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="forecast-base" className="block font-medium text-slate-700 mb-1">
                Base Attendance Target
              </label>
              <input
                id="forecast-base"
                type="number"
                min={1}
                value={forecast.baseAttendanceTarget}
                onChange={(e) =>
                  onUpdateForecast({
                    ...forecast,
                    baseAttendanceTarget: Math.max(1, Number(e.target.value) || 2250),
                  })
                }
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-md text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="forecast-stretch" className="block font-medium text-slate-700 mb-1">
                Stretch Attendance Target
              </label>
              <input
                id="forecast-stretch"
                type="number"
                min={1}
                value={forecast.stretchAttendanceTarget}
                onChange={(e) =>
                  onUpdateForecast({
                    ...forecast,
                    stretchAttendanceTarget: Math.max(1, Number(e.target.value) || 2500),
                  })
                }
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-md text-slate-900"
              />
            </div>
          </div>

          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900">
            <strong>Venue Capacity Disclosure:</strong> {forecast.venueCapacityNote}
          </div>
        </div>

        {/* Layers B & D + JSON Backup / Restore */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Database className="w-4 h-4 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Data Layers & JSON Backup / Export
              </h2>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Manage scenario overrides, execution tasks, and portable JSON workspace backups.
            </p>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <div>
                  <div className="font-semibold text-slate-900">Layer B — Editable Campaign Scenarios</div>
                  <div className="text-slate-500 mt-0.5 tabular-nums">
                    {Object.keys(scenarioOverrides).length} campaign override(s) active in localStorage · Live Spend{' '}
                    {formatINR(analytics.kpis.marketingExpenditureInr)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Object.keys(scenarioOverrides).length === 0}
                  onClick={onResetScenarioOverrides}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                >
                  Clear Scenarios
                </button>
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                <div>
                  <div className="font-semibold text-slate-900">Layer D — Task & Execution Records</div>
                  <div className="text-slate-500 mt-0.5 tabular-nums">
                    {tasks.length} task(s) persisted in localStorage
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResetTasks}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                >
                  Reset Starter Tasks
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON Backup
            </button>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import JSON Backup
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
