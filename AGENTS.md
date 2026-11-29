# AGENTS.md

Keep all answers very concise, and always answer in short, plain English.

## Project rules
- Read `VISION.md` first. Keep the repo clean and small. Few files, few dependencies.
- Anything visual (site, dashboard, PDF, report) follows `TASTE.md`. Add what you learn to it.
- Before touching an adapter, read `docs/PORTAL_NOTES.md` and `docs/SELF_IMPROVING.md`. After a fix, add a note.
- Writes stay two-phase (propose, then user-approved commit). Never log or commit credentials.
- Run `npm run typecheck && npm test` before committing.

## Blocked on an outside login or keys
When the only blocker is something Trace must do on an outside site (sign in, create an API key, copy a secret, set up an OAuth client), do not explain it in the main chat. Spawn a child right away: `room-cli thread spawn --parent-self --shared-sandbox --provider claude-code --model claude-opus-5-5 --title "<Service> setup guide" --prompt ...`.
- The child is very concise: numbered steps, direct links, exact values to type. It checks current menu names with a quick search first. It never touches code or servers and never asks for secrets in chat.
- It ends by telling Trace to say "ready" in the parent thread. Secrets go in only through `room-cli secret request`, one per form, after he says ready.
- Once Trace confirms he is done, the child pings the parent (`room-cli thread tell --parent "done: <what>"`) and archives itself (`room-cli thread archive --self`).
- In the main chat, say one line: what the child is for and what to say when done.

## Protect Trace's usage limit
I (the agent) cannot see his Claude or Codex plan limit (`room-cli usage` only shows Cloud Credits). So spend is capped by rules instead:
- One child agent at a time by default. More than one only if Trace says so for that job.
- Say what a job will cost before starting it: how many agents, which model, roughly how long. Big jobs (several agents, full-site recon, long builds) need his OK first.
- Use medium reasoning and the cheapest model that works. Give each child a narrow task and a clear stop point ("stop and report when you need a login").
- Check in after each child finishes before starting the next. If Trace says "stop" or mentions usage or limits, stop every child at once with `room-cli thread stop` and do nothing else.

## Cheap design iteration
When exploring how something should look or flow, use static images, not working builds.
- Ask a cheap agent (Sonnet, low or medium effort) for 3 or 4 options as PNG screenshots of single static HTML files (one file each, fake data, no framework, no server, no clicking). One viewport per image.
- No build, no Next.js, no tests, no deploy until Trace picks one. One revision round per option at most.
- Show him the images, keep the notes to one line per option, then build only the winner.
- Always keep replies short and plain, as at the top of this file.
