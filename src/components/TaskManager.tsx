import React, { useState } from 'react';
import { Plus, Pencil, Trash2, AlertCircle, Clock, CheckCircle2, X } from 'lucide-react';
import type {
  ComputedCampaignMetrics,
  GrowthTask,
  TaskPriority,
  TaskStatus,
} from '../types/growth';
import { getTaskDeadlineState } from '../utils/analyticsEngine';
import { TEAM_OWNERS } from '../utils/seedData';

interface TaskManagerProps {
  tasks: GrowthTask[];
  campaigns: ComputedCampaignMetrics[];
  onAddTask: (task: Omit<GrowthTask, 'id' | 'createdAt'>) => void;
  onUpdateTask: (task: GrowthTask) => void;
  onDeleteTask: (id: string) => void;
}

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  High: 'text-red-700 font-semibold',
  Medium: 'text-amber-700 font-medium',
  Low: 'text-slate-600',
};

const STATUS_STYLE: Record<TaskStatus, string> = {
  Todo: 'text-slate-700',
  'In Progress': 'text-blue-700 font-medium',
  Blocked: 'text-red-700 font-semibold',
  Completed: 'text-emerald-700 font-medium',
};

export const TaskManager: React.FC<TaskManagerProps> = ({
  tasks,
  campaigns,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus | 'OVERDUE'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [modalTask, setModalTask] = useState<
    | (Omit<GrowthTask, 'id' | 'createdAt'> & { id?: string; createdAt?: string })
    | null
  >(null);

  const overdueTasks = tasks.filter((t) => getTaskDeadlineState(t, todayIso) === 'overdue');
  const upcomingTasks = tasks.filter((t) => getTaskDeadlineState(t, todayIso) === 'upcoming');
  const completedTasks = tasks.filter((t) => t.status === 'Completed');

  const filtered = tasks.filter((t) => {
    const dlState = getTaskDeadlineState(t, todayIso);
    if (statusFilter === 'OVERDUE' && dlState !== 'overdue') return false;
    if (statusFilter !== 'ALL' && statusFilter !== 'OVERDUE' && t.status !== statusFilter) return false;
    if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.campaignName.toLowerCase().includes(q) ||
        t.owner.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openNewTaskModal = () => {
    const due = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    setModalTask({
      title: '',
      campaignId: campaigns[0]?.campaignId ?? 'GENERAL',
      campaignName: campaigns[0]?.campaignName ?? 'General Operations',
      owner: TEAM_OWNERS[0].name,
      priority: 'High',
      startDate: todayIso,
      dueDate: due,
      status: 'Todo',
      description: '',
      createdBy: 'User',
    });
  };

  const openEditTaskModal = (task: GrowthTask) => {
    setModalTask({ ...task });
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTask || !modalTask.title.trim()) return;
    const matchedCamp = campaigns.find((c) => c.campaignId === modalTask.campaignId);
    const campaignName =
      modalTask.campaignId === 'GENERAL'
        ? 'General Operations'
        : matchedCamp?.campaignName ?? modalTask.campaignName;

    if (modalTask.id) {
      onUpdateTask({
        id: modalTask.id,
        title: modalTask.title.trim(),
        campaignId: modalTask.campaignId,
        campaignName,
        owner: modalTask.owner,
        priority: modalTask.priority,
        startDate: modalTask.startDate,
        dueDate: modalTask.dueDate,
        status: modalTask.status,
        description: modalTask.description.trim(),
        createdBy: modalTask.createdBy,
        createdAt: modalTask.createdAt ?? todayIso,
      });
    } else {
      onAddTask({
        title: modalTask.title.trim(),
        campaignId: modalTask.campaignId,
        campaignName,
        owner: modalTask.owner,
        priority: modalTask.priority,
        startDate: modalTask.startDate,
        dueDate: modalTask.dueDate,
        status: modalTask.status,
        description: modalTask.description.trim(),
        createdBy: 'User',
      });
    }
    setModalTask(null);
  };

  return (
    <div className="space-y-6">
      {/* Execution Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Tasks</div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-slate-900 tabular-nums">
            {tasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Persisted locally in Layer D</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-red-700">
            <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Overdue Tasks</span>
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-red-700 tabular-nums">
            {overdueTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Past due date ({todayIso})</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upcoming (Next 7 Days)</span>
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-amber-700 tabular-nums">
            {upcomingTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Active deadlines within 7 days</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Completed</span>
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold text-emerald-700 tabular-nums">
            {completedTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {tasks.length > 0 ? `${Math.round((completedTasks.length / tasks.length) * 100)}% execution rate` : '0%'}
          </div>
        </div>
      </section>

      {/* Overdue & Upcoming Spotlight Row */}
      {(overdueTasks.length > 0 || upcomingTasks.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <h2 className="text-sm font-semibold text-red-800">Overdue Action Items</h2>
            {overdueTasks.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No overdue tasks.</p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-100">
                {overdueTasks.map((t) => (
                  <li key={t.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{t.title}</div>
                      <div className="text-slate-500">
                        {t.campaignName} · {t.owner} · Due <span className="font-mono text-red-700">{t.dueDate}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditTaskModal(t)}
                      className="text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap shrink-0"
                    >
                      Update
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Deadlines (Next 7 Days)</h2>
            {upcomingTasks.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No tasks due within the next 7 days.</p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-100">
                {upcomingTasks.map((t) => (
                  <li key={t.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{t.title}</div>
                      <div className="text-slate-500">
                        {t.campaignName} · {t.owner} · Due <span className="font-mono text-amber-700">{t.dueDate}</span>
                      </div>
                    </div>
                    <span className={`whitespace-nowrap shrink-0 ${STATUS_STYLE[t.status]}`}>{t.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Filter & Create Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, campaigns, owners..."
              aria-label="Search tasks"
              className="w-60 px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Filter by task status"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="OVERDUE">Overdue Only</option>
              <option value="Todo">Todo</option>
              <option value="In Progress">In Progress</option>
              <option value="Blocked">Blocked</option>
              <option value="Completed">Completed</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
              aria-label="Filter by task priority"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openNewTaskModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#132946] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Task
          </button>
        </div>
      </section>

      {/* Task Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks match your current filters.</p>
            <p className="text-xs text-slate-500 mt-1">Create a new execution task or reset filters to view all records.</p>
            <button
              type="button"
              onClick={openNewTaskModal}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#132946]"
            >
              Add First Task
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 text-left font-medium min-w-[240px]">Task Title & Description</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Campaign</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Owner</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Priority</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Start Date</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Due Date</th>
                  <th className="py-2.5 px-3 text-left font-medium whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right font-medium whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const dlState = getTaskDeadlineState(t, todayIso);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{t.description}</div>
                        <div className="text-[11px] text-slate-400 mt-1 font-mono">
                          {t.id} · Source: {t.createdBy}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{t.campaignName}</td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{t.owner}</td>
                      <td className={`py-3 px-3 whitespace-nowrap ${PRIORITY_STYLE[t.priority]}`}>
                        {t.priority}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {t.startDate}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            dlState === 'overdue'
                              ? 'text-red-700 font-semibold'
                              : dlState === 'upcoming'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                          }
                        >
                          {t.dueDate}
                        </span>
                        {dlState === 'overdue' && (
                          <div className="text-[10px] font-sans font-semibold text-red-700">Overdue</div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${t.title}`}
                          value={t.status}
                          onChange={(e) =>
                            onUpdateTask({ ...t, status: e.target.value as TaskStatus })
                          }
                          className={`px-2 py-1 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 ${STATUS_STYLE[t.status]}`}
                        >
                          <option value="Todo">Todo</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Blocked">Blocked</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTaskModal(t)}
                            aria-label={`Edit task ${t.title}`}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(t.id)}
                            aria-label={`Delete task ${t.title}`}
                            className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Task Modal */}
      {modalTask && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h2 id="task-modal-title" className="text-base font-semibold text-slate-900">
                {modalTask.id ? `Edit Task (${modalTask.id})` : 'Create Execution Task'}
              </h2>
              <button
                type="button"
                onClick={() => setModalTask(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-5 space-y-4">
              <div>
                <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Task Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  value={modalTask.title}
                  onChange={(e) => setModalTask({ ...modalTask, title: e.target.value })}
                  placeholder="e.g., Launch Bengaluru referral wave for top 5 engineering campuses"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-campaign" className="block text-xs font-medium text-slate-700 mb-1">
                    Related Campaign
                  </label>
                  <select
                    id="task-campaign"
                    value={modalTask.campaignId}
                    onChange={(e) => setModalTask({ ...modalTask, campaignId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="GENERAL">General Operations</option>
                    {campaigns.map((c) => (
                      <option key={c.campaignId} value={c.campaignId}>
                        {c.campaignId} — {c.campaignName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-owner" className="block text-xs font-medium text-slate-700 mb-1">
                    Owner
                  </label>
                  <select
                    id="task-owner"
                    value={modalTask.owner}
                    onChange={(e) => setModalTask({ ...modalTask, owner: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {TEAM_OWNERS.map((o) => (
                      <option key={o.id} value={o.name}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={modalTask.priority}
                    onChange={(e) =>
                      setModalTask({ ...modalTask, priority: e.target.value as TaskPriority })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={modalTask.status}
                    onChange={(e) =>
                      setModalTask({ ...modalTask, status: e.target.value as TaskStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Todo">Todo</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Blocked">Blocked</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-start" className="block text-xs font-medium text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    id="task-start"
                    type="date"
                    required
                    value={modalTask.startDate}
                    onChange={(e) => setModalTask({ ...modalTask, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label htmlFor="task-due" className="block text-xs font-medium text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    id="task-due"
                    type="date"
                    required
                    value={modalTask.dueDate}
                    onChange={(e) => setModalTask({ ...modalTask, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  id="task-desc"
                  rows={3}
                  value={modalTask.description}
                  onChange={(e) => setModalTask({ ...modalTask, description: e.target.value })}
                  placeholder="Describe concrete execution steps, target KPI threshold, and expected impact..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalTask(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-md hover:bg-[#132946]"
                >
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
