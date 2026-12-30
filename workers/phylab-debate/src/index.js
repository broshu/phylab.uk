import { PROMPT_VERSION, buildPayload, normalizeInput, parseReply } from './chat.js';

const MAX_REQUEST_BYTES = 128 * 1024;
const MAX_PROVIDER_BYTES = 256 * 1024;

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

/** @param {any} env */
function config(env) {
  return {
    apiKey: env.DEEPSEEK_API_KEY || '',
    model: env.AI_MODEL || 'deepseek-flash',
    baseUrl: (env.AI_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''),
    allowedOrigins: new Set(
      String(env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  };
}

/** @param {unknown} data @param {number} [status] @param {Record<string,string>} [extra] */
function json(data, status = 200, extra = {}) {
  return Response.json(data, { status, headers: { ...SECURITY_HEADERS, ...extra } });
}

/** Browsers on an allowed origin only. Returns null for anyone else. */
/** @param {Request} request @param {Set<string>} allowed */
function corsHeaders(request, allowed) {
  const origin = request.headers.get('Origin');
  if (!origin || !allowed.has(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/** @param {ReadableStream<Uint8Array> | null} body @param {number} limit */
async function readLimitedText(body, limit) {
  if (!body) return '';
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new RangeError('Request is too large.');
    }
    chunks.push(value);
  }
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(joined);
}

/** One chat turn. Nothing is stored. @param {Request} request @param {any} env */
async function handleChat(request, env) {
  const settings = config(env);
  const cors = corsHeaders(request, settings.allowedOrigins);
  if (!cors) return json({ error: 'Origin is not allowed.' }, 403);
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return json({ error: 'Content-Type must be application/json.' }, 415, cors);
  }

  let input;
  try {
    input = normalizeInput(JSON.parse(await readLimitedText(request.body, MAX_REQUEST_BYTES)));
  } catch (error) {
    const status = error instanceof RangeError ? 413 : 400;
    return json({ error: error instanceof Error ? error.message : 'Invalid request.' }, status, cors);
  }

  // A reply without a status line or not in English is asked for once more.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(`${settings.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(input, settings.model)),
        signal: AbortSignal.timeout(40_000),
      });
      if (!response.ok) {
        console.error(JSON.stringify({ event: 'deepseek_error', status: response.status }));
        continue;
      }
      const data = JSON.parse(await readLimitedText(response.body, MAX_PROVIDER_BYTES));
      const raw = String(data?.choices?.[0]?.message?.content || '').trim();
      const reply = parseReply(raw, input.group);
      if (reply) return json({ ...reply, raw, version: PROMPT_VERSION }, 200, cors);
      console.error(JSON.stringify({ event: 'reply_unusable', attempt }));
    } catch (error) {
      console.error(JSON.stringify({ event: 'chat_failed', error: error instanceof Error ? error.name : 'unknown' }));
    }
  }
  return json({ error: 'The AI did not answer. Please try again.' }, 502, cors);
}

export default {
  /** @param {Request} request @param {any} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
        const settings = config(env);
        return json({
          ok: true,
          service: 'phylab-debate',
          aiReady: Boolean(settings.apiKey),
          model: settings.model,
          version: PROMPT_VERSION,
        });
      }
      if (url.pathname === '/chat' && request.method === 'OPTIONS') {
        const cors = corsHeaders(request, config(env).allowedOrigins);
        return cors ? new Response(null, { status: 204, headers: cors }) : json({ error: 'Origin is not allowed.' }, 403);
      }
      if (url.pathname === '/chat' && request.method === 'POST') return await handleChat(request, env);
      return json({ error: 'Not found.' }, 404);
    } catch (error) {
      console.error(JSON.stringify({ event: 'unhandled_error', error: error instanceof Error ? error.message : 'unknown' }));
      return json({ error: 'Internal server error.' }, 500);
    }
  },
};
