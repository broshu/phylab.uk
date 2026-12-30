import { AVATARS } from './art.js?v=20261230b';
import { animationCard } from './anims.js?v=20261230c';

// The chat server on the phylab.uk domain, with the workers.dev address as a fallback.
const APIS = ['https://debate-api.phylab.uk/chat', 'https://phylab-debate.dgxwmk9dbm.workers.dev/chat'];

/** POST to the first chat server that answers; remember which one worked. */
let apiIndex = 0;
async function postChat(body) {
  let lastError;
  for (let k = 0; k < APIS.length; k++) {
    const i = (apiIndex + k) % APIS.length;
    try {
      const res = await fetch(APIS[i], { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      apiIndex = i;
      return res;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const NAMES = { aristotle: 'Aristotle', galileo: 'Galileo' };

/**
 * The two groups. The whole conversation is run by one prompt per group in the
 * Worker (workers/phylab-debate/prompts); the opening lines here are the ones
 * the prompts fix.
 */
const GROUPS = {
  debate: {
    path: '/labs/aristotle/',
    opening: {
      speaker: 'aristotle',
      text: 'Young one, a heavy stone falls faster than a light stone. That is my rule. Do you agree? Why?',
    },
    pinned: 'Aristotle says heavier things fall faster. Your task: overturn his rule by reasoning alone.',
    placeholder: 'Argue with Aristotle…',
  },
  guided: {
    path: '/labs/galileo/',
    opening: {
      speaker: 'galileo',
      text: 'Hello. People long ago had a rule: a heavy stone falls faster than a light stone. Do you agree? Why?',
    },
    pinned: 'An old rule says heavier things fall faster. Your task: test it with Galileo by reasoning alone.',
    placeholder: 'Answer Galileo…',
  },
};

/** The address decides the group; the old ?group= link still works. */
const asked = new URLSearchParams(location.search).get('group');
const GROUP = asked in GROUPS ? asked : /\/labs\/galileo\b/.test(location.pathname) ? 'guided' : 'debate';
const G = GROUPS[GROUP];
const STORE = `phylab-aristotle-2-${GROUP}`;

/** Buttons for the first answer: the three cases the prompts name. */
const STARTERS = ['I agree.', 'I disagree.', 'I am not sure.'];
const ASK_HINT = 'Can you give me a hint?';

/** The five points, shown one by one as the student wins them. */
const POINTS = [
  ['joined', 'Join two objects together'],
  ['faster', 'By the rule: heavier together, so faster'],
  ['slower', 'By the rule: held back, so slower'],
  ['contradiction', 'The rule contradicts itself'],
  ['same', 'Without air, all fall equally fast'],
];

const $ = (id) => document.getElementById(id);
const els = {
  messages: $('messages'),
  members: $('members'),
  memberCount: $('memberCount'),
  starters: $('starters'),
  notice: $('notice'),
  form: $('composer'),
  input: $('input'),
  send: $('sendBtn'),
  hint: $('hintBtn'),
  restart: $('restartBtn'),
  points: $('points'),
  progress: $('progress'),
};

/**
 * log: what the chat shows. history: the messages the model gets back, with
 * its full replies (they carry the status line). won: the points won so far.
 */
let state;
let busy = false;

const freshState = () => ({ log: [{ ...G.opening }], history: [], won: [], galileo: GROUP === 'guided' });

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* storage is optional */ }
}

function load() {
  try {
    // Chats of the earlier version cannot go on with the new prompts.
    localStorage.removeItem('phylab-debate-aristotle-v1');
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved && Array.isArray(saved.log) && Array.isArray(saved.history) && Array.isArray(saved.won)) return saved;
  } catch { /* ignore */ }
  return freshState();
}

/* ---------------- rendering ---------------- */

function avatar(speaker) {
  const span = document.createElement('span');
  span.className = 'avatar';
  span.innerHTML = AVATARS[speaker];
  return span;
}

function renderMembers(animate = false) {
  const who = GROUP === 'guided' ? ['galileo', 'student'] : ['aristotle', 'student', ...(state.galileo ? ['galileo'] : [])];
  els.members.replaceChildren(...who.map(avatar));
  if (animate) els.members.lastElementChild.classList.add('arrive');
  els.memberCount.textContent = `${who.length} members`;
}

function messageNode(m, prev) {
  const li = document.createElement('li');
  if (m.speaker === 'system') {
    li.className = 'system';
    li.textContent = m.text;
    return li;
  }
  li.className = `msg ${m.speaker}${m.speaker === 'student' ? ' mine' : ''}${prev && prev.speaker === m.speaker ? ' cont' : ''}`;
  const body = document.createElement('div');
  body.className = 'msg-body';
  if (m.speaker !== 'student') {
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = NAMES[m.speaker];
    body.append(name);
  }
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = m.text;
  body.append(bubble);
  if (m.image) body.append(animationCard(m.image));
  li.append(avatar(m.speaker), body);
  return li;
}

function scrollDown() {
  els.messages.scrollTop = els.messages.scrollHeight;
}

function append(m) {
  state.log.push(m);
  els.messages.append(messageNode(m, state.log[state.log.length - 2]));
  scrollDown();
}

function renderPoints(before = state.won) {
  els.points.replaceChildren(
    ...POINTS.map(([id, label], i) => {
      const li = document.createElement('li');
      const won = state.won.includes(id);
      if (won) li.className = before.includes(id) ? 'done' : 'done reveal';
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      const text = document.createElement('span');
      text.textContent = won ? label : '?';
      li.append(num, text);
      return li;
    }),
  );
  els.progress.textContent = `${state.won.length} / ${POINTS.length}`;
}

function renderControls() {
  const first = !busy && !state.log.some((m) => m.speaker === 'student');
  els.starters.replaceChildren(
    ...(first ? STARTERS : []).map((text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', () => send(text));
      return b;
    }),
  );
  els.send.disabled = busy;
  els.input.disabled = busy;
  els.hint.disabled = busy;
  // After the last point there is nothing left to hint at.
  els.hint.hidden = state.won.includes('same');
  const last = state.log.filter((m) => m.speaker !== 'system' && m.speaker !== 'student').at(-1);
  els.input.placeholder = state.won.includes('same')
    ? `Answer ${NAMES[last.speaker]}, or ask anything…`
    : last.speaker === 'galileo' ? 'Answer Galileo…' : G.placeholder;
}

function renderAll() {
  els.messages.replaceChildren(...state.log.map((m, i) => messageNode(m, state.log[i - 1])));
  renderMembers();
  renderPoints();
  renderControls();
  requestAnimationFrame(scrollDown);
}

/* ---------------- typing animation ---------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let typingNode = null;
function showTyping(speaker) {
  hideTyping();
  typingNode = document.createElement('li');
  typingNode.className = `msg ${speaker} typing`;
  const body = document.createElement('div');
  body.className = 'msg-body';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = `${NAMES[speaker]} is typing…`;
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = '<i></i><i></i><i></i>';
  body.append(name, bubble);
  typingNode.append(avatar(speaker), body);
  els.messages.append(typingNode);
  scrollDown();
}
function hideTyping() {
  typingNode?.remove();
  typingNode = null;
}

/** Galileo coming or going; repeats of the same notice are dropped. */
function moveGalileo(here) {
  if (state.galileo === here) return;
  state.galileo = here;
  append({ speaker: 'system', text: here ? 'Galileo joined the chat' : 'Galileo left the chat' });
  renderMembers(here);
}

async function play(messages) {
  let first = true;
  for (const m of messages) {
    if (m.speaker === 'system') {
      moveGalileo(/joined/.test(m.text));
      continue;
    }
    if (m.speaker === 'galileo') moveGalileo(true);
    if (!first && !reduceMotion) {
      showTyping(m.speaker);
      await sleep(Math.min(1800, 500 + m.text.length * 14));
      hideTyping();
    }
    first = false;
    append(m);
  }
}

/**
 * Pictures for the two scenes the characters describe: Galileo's tower, the
 * first time he tells it, and the feather and coin once the last point is won.
 */
function addPictures(messages, newlyWon) {
  const shown = (id) => state.log.some((m) => m.image === id);
  const tower = messages.find((m) => m.speaker === 'galileo' && /\btower\b/i.test(m.text));
  if (tower && !shown('pisa')) tower.image = 'pisa';
  const feather = messages.find((m) => /feather/i.test(m.text) && /coin/i.test(m.text));
  if (feather && newlyWon.includes('same') && !shown('tube')) feather.image = 'tube';
  return messages;
}

/* ---------------- talking to the Worker ---------------- */

function setNotice(text) {
  els.notice.hidden = !text;
  els.notice.textContent = text || '';
}

async function send(text) {
  const message = text.trim().slice(0, 500);
  if (!message || busy) return;
  busy = true;
  els.input.value = '';
  autosize();
  setNotice('');
  append({ speaker: 'student', text: message });
  renderControls();
  showTyping(state.galileo ? 'galileo' : 'aristotle');

  try {
    const res = await postChat(JSON.stringify({ group: GROUP, message, history: state.history }));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    hideTyping();
    state.history.push({ role: 'user', content: message }, { role: 'assistant', content: data.raw });
    const before = state.won;
    // A point stays won even if a later status line leaves it out.
    state.won = POINTS.map(([id]) => id).filter((id) => before.includes(id) || data.status.won.includes(id));
    await play(addPictures(data.messages, state.won.filter((id) => !before.includes(id))));
    renderPoints(before);
  } catch {
    hideTyping();
    // Take the unanswered message back so the student can resend it.
    if (state.log.at(-1)?.speaker === 'student') {
      state.log.pop();
      els.messages.lastElementChild?.remove();
      els.input.value = message;
      autosize();
    }
    setNotice('No answer came back. Please send your message again.');
  } finally {
    busy = false;
    save();
    renderControls();
    els.input.focus({ preventScroll: true });
  }
}

/* ---------------- events ---------------- */

// Grow with each new line instead of scrolling. scrollHeight leaves out the
// border, so add it back or a scrollbar appears.
function autosize() {
  const box = getComputedStyle(els.input);
  const border = parseFloat(box.borderTopWidth) + parseFloat(box.borderBottomWidth);
  els.input.style.height = 'auto';
  els.input.style.height = `${els.input.scrollHeight + border}px`;
}

els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  send(els.input.value);
});
els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send(els.input.value);
  }
});
els.input.addEventListener('input', autosize);
els.hint.addEventListener('click', () => send(ASK_HINT));
els.restart.addEventListener('click', () => {
  if (busy) return;
  if (state.log.some((m) => m.speaker === 'student') && !confirm('Start again? This chat will be cleared.')) return;
  state = freshState();
  save();
  setNotice('');
  renderAll();
});

// Each group has its own page and keeps its own chat.
document.querySelectorAll('.mode-option').forEach((btn) => {
  btn.setAttribute('aria-pressed', String(btn.dataset.group === GROUP));
  btn.addEventListener('click', () => {
    if (btn.dataset.group !== GROUP && !busy) location.href = GROUPS[btn.dataset.group].path;
  });
});

$('pinnedText').textContent = G.pinned;
// On a phone the chat comes first; the points open with a tap.
if (matchMedia('(max-width: 900px)').matches) $('pointsDetails').open = false;
state = load();
renderAll();
