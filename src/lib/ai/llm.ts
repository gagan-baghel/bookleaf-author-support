import { sql } from '../db';

/**
 * Minimal client for any OpenAI-compatible Chat Completions endpoint (OpenAI by default;
 * Gemini, Groq, OpenRouter etc. work by changing LLM_BASE_URL / LLM_MODEL).
 * The key is read from the server environment only and never reaches the browser.
 */
const BASE_URL = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
export const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
// Optional. Gemini Flash models "think" by default and that eats the output budget; set it to "none" there.
const REASONING_EFFORT = process.env.LLM_REASONING_EFFORT || undefined;

export class LlmUnavailableError extends Error {}

export const llmConfigured = () => Boolean(process.env.LLM_API_KEY);

type ChatRequest = {
  purpose: 'classify' | 'draft';
  ticketId: number;
  system: string;
  user: string;
  maxTokens: number;
  json?: boolean;
  timeoutMs?: number;
};

const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Returns the model's text, or throws LlmUnavailableError so callers can fall back. */
export async function chat(req: ChatRequest): Promise<string> {
  const key = process.env.LLM_API_KEY;
  if (!key) throw new LlmUnavailableError('LLM_API_KEY is not configured');

  const started = Date.now();
  let lastError = 'unknown error';

  // One retry for rate limits / transient failures; anything longer belongs in a queue, not a request.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: LLM_MODEL,
          temperature: req.json ? 0 : 0.4,
          max_tokens: req.maxTokens,
          ...(req.json && { response_format: { type: 'json_object' } }),
          ...(REASONING_EFFORT && { reasoning_effort: REASONING_EFFORT }),
          messages: [
            { role: 'system', content: req.system },
            { role: 'user', content: req.user },
          ],
        }),
        signal: AbortSignal.timeout(req.timeoutMs ?? 15_000),
      });

      if (!res.ok) {
        lastError = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
        if (RETRYABLE.has(res.status) && attempt === 0) {
          const retryAfter = Number(res.headers.get('retry-after'));
          await sleep(Math.min(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000, 3000));
          continue;
        }
        break;
      }

      const data = await res.json();
      const text: string | undefined = data.choices?.[0]?.message?.content;
      if (!text) {
        lastError = 'empty completion';
        break;
      }
      await logCall(req, started, true, data.usage);
      return text;
    } catch (err) {
      lastError = err instanceof Error ? `${err.name}: ${err.message}` : String(err); // timeout / network
      if (attempt === 0) await sleep(500);
    }
  }

  await logCall(req, started, false, undefined, lastError);
  throw new LlmUnavailableError(lastError);
}

async function logCall(
  req: ChatRequest,
  started: number,
  ok: boolean,
  usage?: { prompt_tokens?: number; completion_tokens?: number },
  error?: string,
) {
  try {
    await sql`
      INSERT INTO ai_calls (ticket_id, purpose, model, input_tokens, output_tokens, latency_ms, ok, error)
      VALUES (${req.ticketId}, ${req.purpose}, ${LLM_MODEL}, ${usage?.prompt_tokens ?? null},
              ${usage?.completion_tokens ?? null}, ${Date.now() - started}, ${ok}, ${error ?? null})`;
  } catch (e) {
    console.error('Failed to log AI call', e); // never let telemetry break the request
  }
}
