/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Megaphone,
  Users,
  CheckSquare,
  MessageSquareText,
  Settings,
  Menu,
  X,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import type {
  AnalystMessage,
  CampaignScenarioOverride,
  CompactHistoricalDataset,
  ForecastSettings,
  GrowthTask,
  HistoricalDataset,
  NavSection,
  ProposedTaskDraft,
} from './types/growth';
import { expandCompactDataset } from './utils/datasetLoader';
import { clearUploadedDataset, loadUploadedDataset, saveUploadedDataset } from './utils/indexedDb';
import { computeGrowthAnalytics, getTaskDeadlineState } from './utils/analyticsEngine';
import { buildDefaultStarterTasks, DEFAULT_FORECAST_SETTINGS } from './utils/seedData';
import { OverviewDashboard } from './components/OverviewDashboard';
import { CampaignManager } from './components/CampaignManager';
import { AudienceInsights } from './components/AudienceInsights';
import { TaskManager } from './components/TaskManager';
import { AiGrowthAnalyst } from './components/AiGrowthAnalyst';
import { SettingsDataImport } from './components/SettingsDataImport';

const STORAGE_SCENARIOS = 'campusgrowth_os_scenarios_v1';
const STORAGE_FORECAST = 'campusgrowth_os_forecast_v1';
const STORAGE_TASKS = 'campusgrowth_os_tasks_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'campaigns', label: 'Campaign Manager', icon: Megaphone },
  { id: 'audience', label: 'Audience Insights', icon: Users },
  { id: 'tasks', label: 'Task Manager', icon: CheckSquare },
  { id: 'analyst', label: 'AI Growth Analyst', icon: MessageSquareText },
  { id: 'settings', label: 'Settings & Data Import', icon: Settings },
];

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Layer A: Immutable Historical Dataset (Bundled JSON or IndexedDB Uploaded Workbook)
  const [dataset, setDataset] = useState<HistoricalDataset | null>(null);
  const [loadingDataset, setLoadingDataset] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  // Snapshot & View Filters
  const [snapshotDate, setSnapshotDate] = useState('2025-04-20');
  const [campaignFilter, setCampaignFilter] = useState('ALL');

  // Layer B: Editable Campaign Scenarios
  const [scenarioOverrides, setScenarioOverrides] = useState<Record<string, CampaignScenarioOverride>>(() =>
    readStorage(STORAGE_SCENARIOS, {})
  );

  // Layer C: Future Campaign Forecasts (Bengaluru)
  const [forecast, setForecast] = useState<ForecastSettings>(() =>
    readStorage(STORAGE_FORECAST, DEFAULT_FORECAST_SETTINGS)
  );

  // Layer D: Tasks & Execution Records
  const [tasks, setTasks] = useState<GrowthTask[]>(() =>
    readStorage(STORAGE_TASKS, buildDefaultStarterTasks())
  );

  // AI Analyst State (persisted across tab switches in session)
  const [analystMessages, setAnalystMessages] = useState<AnalystMessage[]>([]);
  const [pendingAnalystPrompt, setPendingAnalystPrompt] = useState<string | null>(null);

  // Load Layer A on mount: IndexedDB uploaded workbook first, else bundled /data/historicalDataset.json
  const loadBundledDataset = async (): Promise<HistoricalDataset> => {
    const res = await fetch('/data/historicalDataset.json');
    if (!res.ok) {
      throw new Error(`Failed to load bundled dataset (${res.status}).`);
    }
    const compact = (await res.json()) as CompactHistoricalDataset;
    return expandCompactDataset(compact);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingDataset(true);
        setDatasetError(null);
        const uploaded = await loadUploadedDataset();
        if (uploaded && active) {
          setDataset(uploaded);
          setLoadingDataset(false);
          return;
        }
        const bundled = await loadBundledDataset();
        if (active) {
          setDataset(bundled);
        }
      } catch (err: unknown) {
        if (active) {
          setDatasetError(err instanceof Error ? err.message : 'Unable to load historical dataset.');
        }
      } finally {
        if (active) setLoadingDataset(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist Layers B, C, D to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCENARIOS, JSON.stringify(scenarioOverrides));
    } catch {
      // Ignore storage quota errors
    }
  }, [scenarioOverrides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FORECAST, JSON.stringify(forecast));
    } catch {
      // Ignore storage quota errors
    }
  }, [forecast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  // Deterministic Analytics Computation (updates immediately on any Layer A/B/C change)
  const analytics = useMemo(() => {
    if (!dataset) return null;
    return computeGrowthAnalytics(dataset, {
      snapshotDate,
      campaignFilter,
      scenarioOverrides,
      forecast,
    });
  }, [dataset, snapshotDate, campaignFilter, scenarioOverrides, forecast]);

  const overdueTaskCount = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return tasks.filter((t) => getTaskDeadlineState(t, today) === 'overdue').length;
  }, [tasks]);

  // Handlers: Layer A
  const handleImportExcelDataset = async (parsed: HistoricalDataset) => {
    await saveUploadedDataset(parsed);
    setDataset(parsed);
    setSnapshotDate(parsed.event[0]?.history_end || '2025-04-20');
  };

  const handleRestoreOriginalDataset = async () => {
    await clearUploadedDataset();
    const bundled = await loadBundledDataset();
    setDataset(bundled);
    setSnapshotDate(bundled.event[0]?.history_end || '2025-04-20');
  };

  // Handlers: Layer B
  const handleSaveCampaignOverride = (ov: CampaignScenarioOverride) => {
    setScenarioOverrides((prev) => ({ ...prev, [ov.campaignId]: ov }));
  };

  const handleRevertCampaign = (campaignId: string) => {
    setScenarioOverrides((prev) => {
      const next = { ...prev };
      delete next[campaignId];
      return next;
    });
  };

  const handleDeleteCustomCampaign = (campaignId: string) => {
    handleRevertCampaign(campaignId);
    if (campaignFilter === campaignId) setCampaignFilter('ALL');
  };

  const handleResetAllOverrides = () => {
    setScenarioOverrides({});
    setCampaignFilter('ALL');
  };

  // Handlers: Layer D
  const handleAddTask = (draft: Omit<GrowthTask, 'id' | 'createdAt'>) => {
    const nextNum =
      tasks.reduce((max, t) => {
        const m = t.id.match(/(\d+)$/);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 100) + 1;
    const newTask: GrowthTask = {
      ...draft,
      id: `TSK-${nextNum}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleUpdateTask = (updated: GrowthTask) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleConfirmProposedTask = (draft: ProposedTaskDraft, messageId: string) => {
    handleAddTask({
      title: draft.title,
      campaignId: draft.campaignId,
      campaignName: draft.campaignName,
      owner: draft.owner,
      priority: draft.priority,
      startDate: draft.startDate,
      dueDate: draft.dueDate,
      status: 'Todo',
      description: draft.description,
      createdBy: 'AI Analyst (Confirmed)',
    });
    setAnalystMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, proposedTaskState: 'confirmed' } : m))
    );
  };

  const handleDismissProposedTask = (messageId: string) => {
    setAnalystMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, proposedTaskState: 'dismissed' } : m))
    );
  };

  const handleNavigateToAnalyst = (presetQuestion?: string) => {
    if (presetQuestion) setPendingAnalystPrompt(presetQuestion);
    setActiveNav('analyst');
    setMobileNavOpen(false);
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Overview Dashboard';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Deep Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B192C] text-slate-100 border-r border-[#132946]">
        <div className="px-5 py-5 border-b border-[#132946]">
          <div className="text-base font-bold tracking-tight text-white">CampusGrowth OS</div>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">
            The Growth Command Center for CampusFest.
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#163154] text-white'
                    : 'text-slate-300 hover:bg-[#132946] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'tasks' && overdueTaskCount > 0 && (
                  <span className="text-[11px] font-mono text-amber-300 tabular-nums shrink-0">
                    {overdueTaskCount} due
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-[#132946] text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-200">Challenge A · Attendee Growth</div>
          <div>Bengaluru · Two-Day Festival</div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
            Base {forecast.baseAttendanceTarget.toLocaleString()} · Stretch{' '}
            {forecast.stretchAttendanceTarget.toLocaleString()}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#0B192C] text-slate-100 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-[#132946] flex items-center justify-between">
              <span className="text-base font-bold text-white">CampusGrowth OS</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md ${
                      isActive ? 'bg-[#163154] text-white' : 'text-slate-300 hover:bg-[#132946]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">CampusFest</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Source & Data Snapshot Indicator */}
            {dataset && analytics && (
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                <span>
                  {dataset.meta.isBundledOriginal ? 'Original Workbook' : 'Uploaded Excel'}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-slate-800">Snapshot {analytics.snapshotDate}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span
                  className={
                    analytics.hasScenarioEdits ? 'text-blue-700 font-medium' : 'text-emerald-700 font-medium'
                  }
                >
                  {analytics.hasScenarioEdits
                    ? `Scenario Active (${analytics.editedCampaignIds.length})`
                    : 'Historical Baseline'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleNavigateToAnalyst()}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#132946] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Ask AI Analyst
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {loadingDataset ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                Loading CampusFest historical dataset & verifying deduplication...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Initializing 9 worksheets (3,685 people · 11,650 interactions · 3,390 check-ins)
              </p>
            </div>
          ) : datasetError || !dataset || !analytics ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-red-900">Unable to load dataset</h2>
                <p className="mt-1 text-xs text-red-800">{datasetError ?? 'Unknown data error.'}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded hover:bg-red-800"
                >
                  Retry
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewDashboard
                  analytics={analytics}
                  forecast={forecast}
                  snapshotDate={snapshotDate}
                  onSnapshotDateChange={setSnapshotDate}
                  campaignFilter={campaignFilter}
                  onCampaignFilterChange={setCampaignFilter}
                  onTargetModeChange={(mode) => setForecast((prev) => ({ ...prev, targetMode: mode }))}
                  onNavigateToAnalyst={handleNavigateToAnalyst}
                  onNavigateToCampaigns={() => setActiveNav('campaigns')}
                />
              )}

              {activeNav === 'campaigns' && (
                <CampaignManager
                  campaigns={analytics.campaigns}
                  unattributedRow={analytics.unattributedRow}
                  onSaveOverride={handleSaveCampaignOverride}
                  onRevertCampaign={handleRevertCampaign}
                  onDeleteCustomCampaign={handleDeleteCustomCampaign}
                  onResetAllOverrides={handleResetAllOverrides}
                />
              )}

              {activeNav === 'audience' && <AudienceInsights analytics={analytics} />}

              {activeNav === 'tasks' && (
                <TaskManager
                  tasks={tasks}
                  campaigns={analytics.campaigns}
                  onAddTask={handleAddTask}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeNav === 'analyst' && (
                <AiGrowthAnalyst
                  analytics={analytics}
                  forecast={forecast}
                  tasks={tasks}
                  datasetMeta={dataset.meta}
                  messages={analystMessages}
                  onMessagesChange={setAnalystMessages}
                  onConfirmProposedTask={handleConfirmProposedTask}
                  onDismissProposedTask={handleDismissProposedTask}
                  pendingPrompt={pendingAnalystPrompt}
                  onClearPendingPrompt={() => setPendingAnalystPrompt(null)}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsDataImport
                  dataset={dataset}
                  analytics={analytics}
                  scenarioOverrides={scenarioOverrides}
                  forecast={forecast}
                  tasks={tasks}
                  onImportExcelDataset={handleImportExcelDataset}
                  onRestoreOriginalDataset={handleRestoreOriginalDataset}
                  onResetScenarioOverrides={handleResetAllOverrides}
                  onUpdateForecast={setForecast}
                  onResetTasks={() => setTasks(buildDefaultStarterTasks())}
                  onImportJsonBackup={(backup) => {
                    if (backup.scenarioOverrides) setScenarioOverrides(backup.scenarioOverrides);
                    if (backup.forecast) setForecast(backup.forecast);
                    if (backup.tasks) setTasks(backup.tasks);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
