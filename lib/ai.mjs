/**
 * Free-tier AI adapter. Supports Google AI Studio (Gemini) and Groq.
 * If neither key is set, the caller falls back to a live-source digest.
 * No key ever reaches the browser: scripts run only in GitHub Actions or locally.
 */

const GEMINI_BASE = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta';
const GROQ_BASE = process.env.GROQ_API_BASE || 'https://api.groq.com/openai/v1';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

export function getAIProvider(env = process.env) {
  if (env.GEMINI_API_KEY) {
    return {
      provider: 'gemini',
      model: env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
      key: env.GEMINI_API_KEY,
    };
  }
  if (env.GROQ_API_KEY) {
    return {
      provider: 'groq',
      model: env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
      key: env.GROQ_API_KEY,
    };
  }
  return null;
}

export function aiLabel(provider) {
  if (!provider) return 'Live feeds';
  return provider.provider === 'gemini' ? 'Gemini' : 'Groq';
}

function stripFences(text) {
  return String(text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseJsonLoose(text) {
  const raw = stripFences(text);
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(raw.slice(start, end + 1));
    }
    throw new Error('The model did not return valid JSON.');
  }
}

async function fetchWithOneRetry(url, options, label) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, { ...options, signal: AbortSignal.timeout(90_000) });
      if (res.ok) return res;
      const body = (await res.text()).slice(0, 600);
      lastError = new Error(`${label} returned HTTP ${res.status}: ${body}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (error) {
      lastError = error;
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1800));
  }
  throw lastError;
}

async function callGemini(provider, { system, user, maxOutputTokens, temperature }) {
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(provider.model)}:generateContent`;
  const res = await fetchWithOneRetry(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': provider.key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature,
          maxOutputTokens,
          responseMimeType: 'application/json',
        },
      }),
    },
    'Gemini',
  );
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((part) => part.text ?? '').join('');
  if (!text.trim()) {
    const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || 'empty response';
    throw new Error(`Gemini returned no text (${reason}).`);
  }
  return text;
}

async function callGroq(provider, { system, user, maxOutputTokens, temperature }) {
  const res = await fetchWithOneRetry(
    `${GROQ_BASE}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.key}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature,
        max_tokens: maxOutputTokens,
        response_format: { type: 'json_object' },
      }),
    },
    'Groq',
  );
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  if (!text.trim()) {
    const reason = data?.choices?.[0]?.finish_reason || 'empty response';
    throw new Error(`Groq returned no text (${reason}).`);
  }
  return text;
}

/**
 * Ask the configured free AI model for a JSON object.
 * Returns { data, provider, model }. Throws when no key is configured or the call fails.
 */
export async function askAIJson({ system, user, maxOutputTokens = 2400, temperature = 0.45, env = process.env }) {
  const provider = getAIProvider(env);
  if (!provider) throw new Error('No AI key is configured (set GEMINI_API_KEY or GROQ_API_KEY).');

  const text = provider.provider === 'gemini'
    ? await callGemini(provider, { system, user, maxOutputTokens, temperature })
    : await callGroq(provider, { system, user, maxOutputTokens, temperature });

  return {
    data: parseJsonLoose(text),
    provider: provider.provider,
    model: provider.model,
  };
}
