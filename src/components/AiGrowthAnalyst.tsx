import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Database,
  Loader2,
  Trash2,
  ClipboardCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  AnalystMessage,
  ForecastSettings,
  GrowthAnalyticsResult,
  GrowthTask,
  HistoricalDataset,
  ProposedTaskDraft,
} from '../types/growth';
import { buildAnalystContext, formatINR, formatNumber } from '../utils/analyticsEngine';

interface AiGrowthAnalystProps {
  analytics: GrowthAnalyticsResult;
  forecast: ForecastSettings;
  tasks: GrowthTask[];
  datasetMeta: HistoricalDataset['meta'];
  messages: AnalystMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<AnalystMessage[]>>;
  onConfirmProposedTask: (draft: ProposedTaskDraft, messageId: string) => void;
  onDismissProposedTask: (messageId: string) => void;
  pendingPrompt?: string | null;
  onClearPendingPrompt?: () => void;
}

const EXAMPLE_QUESTIONS = [
  'Which campaign has the lowest cost per actual attendee?',
  'Why is Paid Social more expensive than Student Referrals?',
  'What should we scale next week?',
  'What will happen if I reduce Paid Social budget by ₹10,000?',
  'Are we on track to achieve 2,500 attendees?',
  'Which tasks are overdue?',
  'Create a campaign optimisation task for our highest-efficiency channel.',
  'What is our venue capacity for Bengaluru?',
];

// Safe Markdown renderer (no dangerouslySetInnerHTML)
function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-800 rounded">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMarkdown({ content }: { content: string }) {
  const normalized = content
    .replace(/\s+(###\s+)/g, '\n$1')
    .replace(/\s+(##\s+)/g, '\n$1')
    .replace(/\s+(\*\s+\*\*)/g, '\n$1');
  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="list-disc pl-5 space-y-1 my-2 text-sm text-slate-700">
          {listItems.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (/^[-*•]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^([-*•]|\d+\.)\s+/, ''));
      return;
    }
    flushList(idx);
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={idx} className="text-sm font-semibold text-slate-900 mt-3 mb-1">
          {renderInline(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={idx} className="text-base font-semibold text-slate-900 mt-3 mb-1">
          {renderInline(line.slice(3))}
        </h3>
      );
    } else {
      blocks.push(
        <p key={idx} className="text-sm text-slate-700 leading-relaxed my-1.5">
          {renderInline(line)}
        </p>
      );
    }
  });
  flushList(lines.length);

  return <div>{blocks}</div>;
}

export const AiGrowthAnalyst: React.FC<AiGrowthAnalystProps> = ({
  analytics,
  forecast,
  tasks,
  datasetMeta,
  messages,
  onMessagesChange,
  onConfirmProposedTask,
  onDismissProposedTask,
  pendingPrompt,
  onClearPendingPrompt,
}) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const liveContext = buildAnalystContext(analytics, forecast, tasks, datasetMeta);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (pendingPrompt) {
      setInput(pendingPrompt);
      onClearPendingPrompt?.();
    }
  }, [pendingPrompt, onClearPendingPrompt]);

  const sendQuery = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: AnalystMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const freshContext = buildAnalystContext(analytics, forecast, tasks, datasetMeta);
      // Exclude any prior failed turns (both the error bubble and its preceding user prompt)
      const cleanHistory: { role: 'user' | 'assistant'; content: string }[] = [];
      for (let i = 0; i < nextHistory.length; i++) {
        const cur = nextHistory[i];
        const next = nextHistory[i + 1];
        if (cur.error) continue;
        if (cur.role === 'user' && next?.error) continue;
        cleanHistory.push({ role: cur.role, content: cur.content });
      }
      const res = await fetch('/api/analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: cleanHistory,
          contextSnapshot: freshContext,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || `Request failed with status ${res.status}`);
      }

      const assistantMsg: AnalystMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: payload.answerMarkdown || 'No response content returned.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citations: payload.citations ?? [],
        dataWarnings: payload.dataWarnings ?? [],
        proposedTask: payload.proposedTask ?? null,
        proposedTaskState: payload.proposedTask ? 'pending' : undefined,
      };
      onMessagesChange((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI Growth Analyst.';
      onMessagesChange((prev) => [
        ...prev,
        {
          id: `msg-e-${Date.now()}`,
          role: 'assistant',
          content: `Analysis request failed: ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuery(input);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Chat Workspace */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg flex flex-col min-h-[640px] max-h-[78vh]">
        {/* Header Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">AI Growth Analyst & Copilot</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Live Gemini grounding · Snapshot {analytics.snapshotDate} ·{' '}
              {formatNumber(analytics.kpis.uniqueVerifiedAttendees)} attendees ·{' '}
              {formatINR(analytics.kpis.marketingExpenditureInr)} spend
              {analytics.hasScenarioEdits ? ' · Live scenario edits active' : ''}
            </p>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Chat
            </button>
          )}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="py-8 max-w-2xl mx-auto">
              <h3 className="text-base font-semibold text-slate-900">
                Ask any analytical, diagnostic, or scenario question
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Every query sends a fresh deterministic calculation snapshot from your active dataset, live Campaign Manager edits, Bengaluru forecast targets (Base 2,250 / Stretch 2,500), and Task Manager queue to Gemini.
              </p>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuery(q)}
                    className="text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-900 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-lg px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#0B192C] text-white text-sm'
                      : msg.error
                        ? 'bg-red-50 border border-red-200 text-red-900 text-sm'
                        : 'bg-slate-50 border border-slate-200 text-slate-800 w-full'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : msg.error ? (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-red-900">Gemini API Error</p>
                        <p className="mt-1 text-xs text-red-800">{msg.content}</p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <SafeMarkdown content={msg.content} />

                      {/* Traceable Citations */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                            Source Figures & Traceability
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {msg.citations.map((cit, i) => (
                              <div
                                key={i}
                                className="bg-white border border-slate-200 rounded px-2.5 py-2 text-xs min-w-0"
                              >
                                <div className="text-slate-500 text-[11px] leading-snug break-words">
                                  {cit.label}
                                </div>
                                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums break-words">
                                  {cit.value}
                                </div>
                                <div className="text-[10px] text-slate-400 break-words mt-0.5">
                                  {cit.source}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Data Warnings / Uncertainty Notes */}
                      {msg.dataWarnings && msg.dataWarnings.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 space-y-1">
                          {msg.dataWarnings.map((w, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-xs text-amber-800">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Proposed Task Confirmation Card */}
                      {msg.proposedTask && (
                        <div className="mt-4 bg-white border border-blue-200 rounded-md p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
                              <ClipboardCheck className="w-4 h-4 text-blue-700" aria-hidden="true" />
                              <span>Proposed Execution Task (Confirmation Required)</span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500">
                              {msg.proposedTask.campaignName} · {msg.proposedTask.priority} Priority
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {msg.proposedTask.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            {msg.proposedTask.description}
                          </p>
                          <div className="mt-2 text-[11px] text-slate-500 tabular-nums">
                            Owner: <strong className="text-slate-700">{msg.proposedTask.owner}</strong> · Start:{' '}
                            <span className="font-mono">{msg.proposedTask.startDate}</span> · Due:{' '}
                            <span className="font-mono">{msg.proposedTask.dueDate}</span>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                            {msg.proposedTaskState === 'confirmed' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                                <CheckCircle2 className="w-4 h-4" />
                                Confirmed & saved to Task Manager
                              </span>
                            ) : msg.proposedTaskState === 'dismissed' ? (
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <XCircle className="w-4 h-4" />
                                Proposal dismissed (not saved)
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onConfirmProposedTask(msg.proposedTask!, msg.id)}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  Confirm & Save Task
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDismissProposedTask(msg.id)}
                                  className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <span className="mt-1 text-[10px] text-slate-400 font-mono">{msg.timestamp}</span>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 w-fit">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
              <span>Analyzing live deterministic metrics with Gemini...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="p-3.5 border-t border-slate-200 bg-white rounded-b-lg">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              placeholder="Ask about CPA, campaign bottlenecks, budget scenarios, overdue tasks, or request a task..."
              aria-label="Ask AI Growth Analyst"
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#0B192C] hover:bg-[#132946] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Ask Analyst
            </button>
          </div>
        </form>
      </section>

      {/* Right Sidebar: Quick Prompts + Live Grounding Inspector */}
      <aside className="xl:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-slate-900">Live Grounding Summary</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Exact deterministic figures sent to Gemini on your next prompt
          </p>
          <dl className="mt-3 space-y-2 text-xs tabular-nums">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <dt className="text-slate-500">Snapshot / Source</dt>
              <dd className="font-mono text-slate-900">
                {analytics.snapshotDate} {analytics.hasScenarioEdits ? '(Edited)' : '(Baseline)'}
              </dd>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <dt className="text-slate-500">Unique External Attendees</dt>
              <dd className="font-mono font-semibold text-emerald-700">
                {formatNumber(analytics.kpis.uniqueVerifiedAttendees)}
              </dd>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <dt className="text-slate-500">Total Expenditure</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {formatINR(analytics.kpis.marketingExpenditureInr)}
              </dd>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <dt className="text-slate-500">Blended CPA</dt>
              <dd className="font-mono font-semibold text-blue-700">
                {formatINR(analytics.kpis.costPerUniqueAttendeeInr, 2)}
              </dd>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <dt className="text-slate-500">Bengaluru Base / Stretch</dt>
              <dd className="font-mono text-slate-900">
                {formatNumber(forecast.baseAttendanceTarget)} / {formatNumber(forecast.stretchAttendanceTarget)}
              </dd>
            </div>
            <div className="flex justify-between py-1">
              <dt className="text-slate-500">Venue Capacity</dt>
              <dd className="font-mono text-amber-700">Not in source data</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => setShowContext((v) => !v)}
            className="mt-3 w-full inline-flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-slate-500" />
              Inspect Live JSON Payload
            </span>
            {showContext ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showContext && (
            <pre className="mt-2.5 p-2.5 bg-slate-900 text-slate-100 text-[10px] font-mono rounded-md max-h-64 overflow-auto">
              {JSON.stringify(liveContext, null, 2)}
            </pre>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-slate-900">Suggested Questions</h3>
          <div className="mt-2.5 space-y-1.5">
            {EXAMPLE_QUESTIONS.slice(0, 6).map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendQuery(q)}
                className="w-full text-left px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-50 hover:text-blue-800 rounded border border-transparent hover:border-slate-200 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
};
