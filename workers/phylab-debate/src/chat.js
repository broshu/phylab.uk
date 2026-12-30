/**
 * One chat turn. The whole lesson is in the group's prompt (prompts/debate.md,
 * prompts/guided.md); this file only passes the chat on to the model and
 * splits the reply into chat lines and the status line.
 */
import DEBATE from '../prompts/debate.md';
import GUIDED from '../prompts/guided.md';

export const PROMPT_VERSION = 'aristotle-prompts-2026-12-27-en';

const PROMPTS = { debate: DEBATE, guided: GUIDED };

const EMPTY_STATUS = '[Won: none | No progress: 0 | Hint: 0 | Source: not yet]';

/**
 * The prompts open with a fixed line after the student's first message. The
 * page shows that line at once, so every chat starts from these two messages.
 */
export const OPENINGS = {
  debate: `Aristotle: Young one, a heavy stone falls faster than a light stone. That is my rule. Do you agree? Why?\n${EMPTY_STATUS}`,
  guided: `Galileo: Hello. People long ago had a rule: a heavy stone falls faster than a light stone. Do you agree? Why?\n${EMPTY_STATUS}`,
};

const MAX_MESSAGE_CHARS = 500;
const MAX_REPLY_CHARS = 2000;
const MAX_HISTORY = 80;
const CJK = /[぀-ヿ㐀-鿿가-힯＀-￯]/;

/** The five points, in the words of the status line, and their ids on the page. */
const POINTS = [
  ['joined', /joined/i],
  ['faster', /faster/i],
  ['slower', /slower/i],
  ['contradiction', /contradiction/i],
  ['same', /same speed/i],
];

/** @param {unknown} value @param {number} max */
function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
}

/**
 * Validate the request body. Throws on anything the page would never send.
 * @param {unknown} body
 */
export function normalizeInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Body must be a JSON object.');
  const raw = /** @type {Record<string, any>} */ (body);
  if (raw.group !== 'debate' && raw.group !== 'guided') throw new Error('Unknown group.');
  const message = cleanText(raw.message, MAX_MESSAGE_CHARS);
  if (!message) throw new Error('Message is empty.');
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .map((item) => {
      const role = item?.role === 'assistant' ? 'assistant' : 'user';
      return { role, content: cleanText(item?.content, role === 'user' ? MAX_MESSAGE_CHARS : MAX_REPLY_CHARS) };
    })
    .filter((item) => item.content)
    .slice(-MAX_HISTORY);
  return { group: /** @type {'debate' | 'guided'} */ (raw.group), message, history };
}

/**
 * @param {ReturnType<typeof normalizeInput>} input
 * @param {{model: string, thinking: boolean}} settings
 */
export function buildPayload(input, settings) {
  return {
    model: settings.model,
    thinking: { type: settings.thinking ? 'enabled' : 'disabled' },
    ...(settings.thinking ? {} : { temperature: 0.3 }),
    max_tokens: settings.thinking ? 8000 : 700,
    stream: false,
    messages: [
      { role: 'system', content: PROMPTS[input.group] },
      { role: 'user', content: 'Hello.' },
      { role: 'assistant', content: OPENINGS[input.group] },
      ...input.history,
      { role: 'user', content: input.message },
    ],
  };
}

/**
 * Split a model reply into chat lines and the status. Returns null when it is
 * not usable (no line by a character, no status line, or not in English).
 * @param {string} content
 * @param {'debate' | 'guided'} group
 */
export function parseReply(content, group) {
  const speakers = group === 'guided' ? ['galileo'] : ['aristotle', 'galileo'];
  /** @type {{speaker: string, text: string}[]} */
  const messages = [];
  /** @type {{won: string[], hint: number, source: string} | null} */
  let status = null;
  for (const rawLine of content.split('\n')) {
    const line = rawLine.replace(/[*`]/g, '').trim();
    if (!line) continue;
    const state = line.match(/\[\s*Won:\s*([^|\]]*)\|[^\]]*?Hint:\s*(\d)[^|\]]*\|\s*Source:\s*([^\]]*)\]?/i);
    if (state) {
      status = { won: POINTS.filter(([, re]) => /** @type {RegExp} */ (re).test(state[1])).map(([id]) => String(id)), hint: Number(state[2]), source: state[3].trim() };
      continue;
    }
    const door = line.match(/^\[?\s*Galileo (joins|leaves) the chat\s*\.?\]?$/i);
    if (door) {
      if (group === 'debate') messages.push({ speaker: 'system', text: `Galileo ${door[1].toLowerCase() === 'joins' ? 'joined' : 'left'} the chat` });
      continue;
    }
    const spoken = line.match(/^(Aristotle|Galileo|Student)\s*:\s*(.*)$/i);
    if (spoken) {
      const speaker = spoken[1].toLowerCase();
      if (speakers.includes(speaker) && spoken[2]) messages.push({ speaker, text: spoken[2].trim() });
      continue;
    }
    const last = messages.at(-1);
    if (last && last.speaker !== 'system') last.text += ` ${line}`;
    else messages.push({ speaker: speakers[0], text: line });
  }
  if (!status || !messages.some((m) => m.speaker !== 'system')) return null;
  if (messages.some((m) => CJK.test(m.text))) return null;
  return { messages, status };
}
