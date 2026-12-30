# Debate Aristotle Worker

Backend for the **Debate Aristotle** lab: `/labs/aristotle/` (debate group) and
`/labs/galileo/` (guided group). It is the English version for readers.

Each group runs on **one prompt**, given to the model as the system message:

- `prompts/debate.md` — the student argues with Aristotle; Galileo comes only to give a hint.
- `prompts/guided.md` — the student tests the rule with Galileo; nobody argues.

They are translations of the two Chinese prompt files, with one added line ("Always write
in English"). The length limit of 80 Chinese characters became 50 words. Five points, hints and ending are the same in both.

The code has no lesson logic. `src/chat.js` passes the whole chat to the model
and splits its reply into chat lines and the status line
(`[Won: … | No progress: … | Hint: … | Source: …]`). The page shows the points
won and sends the full replies back as history. The page shows the opening line
at once, so each chat starts from that line.

## API

`POST /chat` from an allowed origin (`ALLOWED_ORIGINS`):

```json
{ "group": "debate", "message": "...", "history": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }] }
```

The answer holds `messages`, `status.won` and `raw` (the full reply, for the
history). A reply without a status line or not in English is asked for once
more; if that fails too, the answer is 502 and the reader can send again.

Chats are not saved. `GET /health` reports whether the key is set.

## Settings

- `DEEPSEEK_API_KEY` is kept as a **build** secret (Worker → Settings → Builds → Variables and secrets). `npm run deploy` (`scripts/deploy.sh`) copies it to the runtime secret on every deploy.
- `AI_MODEL` is `deepseek-flash`, with thinking on: without it the model breaks the hint rules.

## The earlier version

Until 30 December 2026 the lab ran on a step script in code, in English and
Chinese, and saved chats to the D1 database `phylab-debate-records`. The database
is untouched. The code is in the git history: `git show 39c5461:workers/phylab-debate/src/steps.js`.

## Check locally

```bash
npm install
npm run check
```
