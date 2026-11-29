import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ANALYST_SYSTEM_INSTRUCTION = `You are the Embedded AI Growth Analyst & Copilot inside CampusGrowth OS ("The Growth Command Center for CampusFest"), supporting Challenge A – Attendee Growth for a proposed two-day college festival in Bengaluru, India.

STRICT DATA GROUNDING & ANALYTICAL RULES:
1. Use ONLY the exact numbers, campaigns, tasks, targets, and scenario edits provided in the JSON context snapshot for this request. Never invent, extrapolate silently, or use hardcoded numbers from memory.
2. Always distinguish clearly between:
   - Layer A (Original Historical Dataset: CampusFest 2025, 12–13 Apr 2025, synthetic source workbook)
   - Layer B (Editable Campaign Scenarios — any live user overrides to budgets, spend, metrics, or status)
   - Layer C (Bengaluru Future Forecast Targets: Base 2,250 / Stretch 2,500 — forecast targets, NOT historical results)
   - Layer D (Task & Execution Records — current task list, overdue items, upcoming deadlines)
3. Show the exact source figures and explicit calculation logic (e.g., "Cost per unique attendee = ₹19,000 / 275 = ₹69.09") behind every quantitative conclusion.
4. For hypothetical/what-if questions (e.g., "What happens if I reduce Paid Social budget by ₹10,000?"), compute clearly using the live campaign's current Cost per Attendee (CPA) and state the assumption explicitly (linear CPA assumption vs. marginal diminishing returns not captured in source data).
5. HONEST UNCERTAINTY: If a user asks about data that is NOT in the dataset (for example: venue capacity, ticket pricing/revenue, student demographics such as age/gender/college/city, channel-level historical budget caps, or post-event survey scores), explicitly state that the source dataset does not contain that information. Never fabricate missing fields. Note explicitly that venue capacity must be verified before making any capacity claims.
6. Respect the dataset integrity rules:
   - Unique external attendees = distinct person_id with result="admitted", verification="verified", and person_type="external" (deduplicated by event_id).
   - Never treat summed platform reported_reach or impressions as unique people.
   - Keep unattributed walk-ins separate from campaign-attributed attendees and do not claim walk-ins have zero acquisition cost.
7. TASK PROPOSALS: If the user asks to create, draft, or schedule a task/action item — or asks for a concrete optimization action they can track — populate the \`proposedTask\` field with a specific, well-scoped task tied to a real campaign ID/name and owner from the context. Never claim the task is already saved; state that it is proposed for their confirmation. If the user is purely asking an informational question without requesting a task, omit \`proposedTask\` (or leave its \`shouldPropose\` false).
8. Be concise, sharp, structured with short bullets/tables in Markdown, and directly answer the user's question first.`;

const ANALYST_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answerMarkdown: {
      type: Type.STRING,
      description: 'Clear, structured markdown answer citing exact live figures and explicit calculation steps.',
    },
    citations: {
      type: Type.ARRAY,
      description: '3 to 6 concise key source figures referenced in the answer for traceability.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Short metric label (under 8 words).' },
          value: { type: Type.STRING, description: 'Concise exact figure or formula.' },
          source: { type: Type.STRING, description: 'Short layer/field source name.' },
        },
        required: ['label', 'value', 'source'],
      },
    },
    dataWarnings: {
      type: Type.ARRAY,
      description: 'Short caveats, assumptions, or missing-data disclosures relevant to this answer.',
      items: { type: Type.STRING },
    },
    proposedTask: {
      type: Type.OBJECT,
      description: 'Optional proposed task requiring user confirmation before saving to Task Manager.',
      properties: {
        shouldPropose: { type: Type.BOOLEAN },
        title: {
          type: Type.STRING,
          description: 'Concise plain-text task title (maximum 10 words, no bracketed metadata tags).',
        },
        campaignId: { type: Type.STRING, description: 'Campaign ID such as C05 or GENERAL.' },
        campaignName: { type: Type.STRING, description: 'Campaign name matching the context.' },
        owner: { type: Type.STRING, description: 'Owner name from the campaign/team list.' },
        priority: { type: Type.STRING, description: 'High, Medium, or Low' },
        startDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        dueDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
        description: {
          type: Type.STRING,
          description: '2-3 concise sentences describing concrete execution steps and target KPI.',
        },
        rationale: { type: Type.STRING, description: '1 short sentence explaining why this task matters.' },
      },
      required: ['shouldPropose'],
    },
  },
  required: ['answerMarkdown', 'citations', 'dataWarnings'],
};

function sanitizeShortText(raw: unknown, maxLen: number): string {
  const cleaned = String(raw || '')
    .replace(/\s*\[[^\]]{1,40}\]\.?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function parseUpstreamError(err: unknown): { status: number; message: string; retryable: boolean } {
  const raw = err instanceof Error ? err.message : String(err || 'Unexpected server error');
  let code: number | undefined;
  let apiStatus = '';
  let apiMessage = raw;

  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error) {
      code = typeof parsed.error.code === 'number' ? parsed.error.code : undefined;
      apiStatus = String(parsed.error.status || '');
      apiMessage = String(parsed.error.message || raw);
    }
  } catch {
    // Raw message is plain text
  }

  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'GEMINI_API_KEY is not configured in server environment.', retryable: false };
  }
  if (code === 429 || apiStatus === 'RESOURCE_EXHAUSTED' || raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached for the current key. Please wait briefly or select a billing-enabled API key in Settings > Secrets.',
      retryable: false,
    };
  }
  if (code === 503 || apiStatus === 'UNAVAILABLE' || raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'Gemini is experiencing a brief traffic spike. Please retry your question in a moment.',
      retryable: true,
    };
  }
  if (code === 403 || apiStatus === 'PERMISSION_DENIED') {
    return {
      status: 403,
      message: 'Gemini API key permission denied. Please verify your API key in Settings > Secrets.',
      retryable: false,
    };
  }
  return { status: 500, message: apiMessage.slice(0, 320), retryable: false };
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const info = parseUpstreamError(err);
      if (!info.retryable || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CampusGrowth OS' });
  });

  app.post('/api/analyst', async (req, res) => {
    try {
      const { messages, contextSnapshot } = req.body as {
        messages?: ChatMessageInput[];
        contextSnapshot?: Record<string, unknown>;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'At least one user message is required.' });
      }
      if (!contextSnapshot || typeof contextSnapshot !== 'object') {
        return res.status(400).json({ error: 'Live application contextSnapshot is required.' });
      }

      const ai = getGeminiClient();

      // Build clean alternating conversation history with fresh live snapshot injected on latest turn
      const trimmedHistory = messages.slice(-10);
      const contents = trimmedHistory.map((m, idx) => {
        const isLast = idx === trimmedHistory.length - 1;
        const text =
          isLast && m.role === 'user'
            ? `LIVE APPLICATION DATA SNAPSHOT (deterministic calculations from current app state — ALWAYS treat these live figures as the source of truth even if earlier chat turns mentioned prior numbers):\n\`\`\`json\n${JSON.stringify(contextSnapshot)}\n\`\`\`\n\nUSER QUESTION:\n${m.content}`
            : m.content;
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text }],
        };
      });

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: ANALYST_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: ANALYST_RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini returned an empty response.' });
      }

      const parsed = JSON.parse(rawText);
      const cleanCitations = Array.isArray(parsed.citations)
        ? parsed.citations.slice(0, 8).map((c: Record<string, unknown>) => ({
            label: sanitizeShortText(c?.label, 72),
            value: sanitizeShortText(c?.value, 96),
            source: sanitizeShortText(c?.source, 84),
          }))
        : [];

      const proposed =
        parsed.proposedTask && parsed.proposedTask.shouldPropose && parsed.proposedTask.title
          ? {
              title: sanitizeShortText(parsed.proposedTask.title, 110),
              campaignId: sanitizeShortText(parsed.proposedTask.campaignId || 'GENERAL', 24),
              campaignName: sanitizeShortText(parsed.proposedTask.campaignName || 'General Growth', 64),
              owner: sanitizeShortText(parsed.proposedTask.owner || 'Meera Iyer', 48),
              priority: ['High', 'Medium', 'Low'].includes(parsed.proposedTask.priority)
                ? parsed.proposedTask.priority
                : 'High',
              startDate: String(parsed.proposedTask.startDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
              dueDate: String(
                parsed.proposedTask.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
              ).slice(0, 10),
              description: sanitizeShortText(parsed.proposedTask.description || '', 420),
              rationale: sanitizeShortText(parsed.proposedTask.rationale || '', 220),
            }
          : null;

      return res.json({
        answerMarkdown: String(parsed.answerMarkdown || ''),
        citations: cleanCitations,
        dataWarnings: Array.isArray(parsed.dataWarnings)
          ? parsed.dataWarnings.map((w: unknown) => sanitizeShortText(w, 240))
          : [],
        proposedTask: proposed,
        model: 'gemini-4-hydrogen',
      });
    } catch (err: unknown) {
      const info = parseUpstreamError(err);
      console.error('[CampusGrowth OS /api/analyst error]:', info.status, info.message);
      return res.status(info.status).json({ error: info.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusGrowth OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
