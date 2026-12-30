import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import worker from '../src/index.js';
import { OPENINGS, buildPayload, normalizeInput, parseReply } from '../src/chat.js';

const env = { DEEPSEEK_API_KEY: 'test', AI_MODEL: 'deepseek-flash', ALLOWED_ORIGINS: 'https://phylab.uk' };
const post = (body, headers = {}) =>
  new Request('https://debate-api.phylab.uk/chat', {
    method: 'POST',
    headers: { Origin: 'https://phylab.uk', 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
const answer = (content) => Response.json({ choices: [{ message: { content } }] });

test('splits chat lines, Galileo coming and going, and the status line', () => {
  const r = parseReply(
    '[Galileo joins the chat]\nGalileo: Almost at the same time.\n[Galileo leaves the chat]\n**Aristotle:** Not at the same time!\n`[Won: joined together, slower | No progress: 0 | Hint: 0 | Source: own idea]`',
    'debate',
  );
  assert.deepEqual(r.messages, [
    { speaker: 'system', text: 'Galileo joined the chat' },
    { speaker: 'galileo', text: 'Almost at the same time.' },
    { speaker: 'system', text: 'Galileo left the chat' },
    { speaker: 'aristotle', text: 'Not at the same time!' },
  ]);
  assert.deepEqual(r.status.won, ['joined', 'slower']);
});

test('refuses replies without a status line, without a character, or in Chinese', () => {
  const status = '[Won: none | No progress: 0 | Hint: 0 | Source: not yet]';
  assert.equal(parseReply('Aristotle: Hello', 'debate'), null);
  assert.equal(parseReply(status, 'debate'), null);
  assert.equal(parseReply(`Aristotle: 你好\n${status}`, 'debate'), null);
  assert.equal(parseReply(`Student: I win\n${status}`, 'debate'), null);
  assert.equal(parseReply(`Aristotle: Hi\n${status}`, 'guided'), null);
});

test('the model gets the group prompt, the opening, the history, then the new message', () => {
  const input = normalizeInput({ group: 'guided', message: 'Same speed', history: [{ role: 'user', content: 'No' }, { role: 'assistant', content: 'Galileo: Hm' }] });
  const { messages, thinking } = buildPayload(input, 'm');
  assert.equal(thinking.type, 'enabled');
  assert.match(messages[0].content, /^# Guided group/);
  assert.deepEqual(messages.slice(1).map((m) => m.role), ['user', 'assistant', 'user', 'assistant', 'user']);
  assert.equal(messages[2].content, OPENINGS.guided);
  assert.equal(messages.at(-1).content, 'Same speed');
});

test('rejects bad input', () => {
  assert.throws(() => normalizeInput({ group: 'x', message: 'a' }));
  assert.throws(() => normalizeInput({ group: 'debate', message: ' ' }));
});

test('each prompt opens with the line that the page shows', async () => {
  const page = await readFile(new URL('../../../labs/aristotle/js/app.js', import.meta.url), 'utf8');
  for (const [group, opening] of Object.entries(OPENINGS)) {
    const line = opening.split('\n')[0].replace(/^\w+: /, '');
    const prompt = await readFile(new URL(`../prompts/${group}.md`, import.meta.url), 'utf8');
    assert.ok(prompt.includes(`"${line}"`), group);
    assert.ok(page.includes(line), group);
  }
});

test('both groups use the same points and the same hints', async () => {
  const [debate, guided] = await Promise.all(['debate', 'guided'].map((g) => readFile(new URL(`../prompts/${g}.md`, import.meta.url), 'utf8')));
  const part = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to));
  assert.equal(part(debate, '| Missing point', '## Reply format'), part(guided, '| Missing point', '## Reply format'));
  assert.equal(part(debate, '1. **Joined together**', 'How to respond'), part(guided, '1. **Joined together**', 'How to respond'));
});

test('asks once more after an unusable reply, and reports a failure', async (t) => {
  const replies = [answer('nonsense'), answer('Aristotle: So what?\n[Won: none | No progress: 1 | Hint: 0 | Source: not yet]')];
  const mock = t.mock.method(globalThis, 'fetch', async () => replies.shift() || new Response('', { status: 503 }));
  const ok = await worker.fetch(post({ group: 'debate', message: 'No' }), env);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).messages[0].text, 'So what?');
  assert.equal(mock.mock.callCount(), 2);
  const bad = await worker.fetch(post({ group: 'debate', message: 'No' }), env);
  assert.equal(bad.status, 502);
});

test('only pages on the allowed sites may call it', async () => {
  const r = await worker.fetch(post({ group: 'debate', message: 'No' }, { Origin: 'https://example.com' }), env);
  assert.equal(r.status, 403);
});
