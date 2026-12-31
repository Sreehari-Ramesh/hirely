# Hirely

Hirely is an AI job agent for job seekers in the UAE. Twice a day, at 09:00 and 18:00 Gulf time, it reads public Greenhouse, Lever, Ashby and SuccessFactors career sites, searches Workable for your target titles, scores every opening against your real CV, and prepares a tailored application for the ones worth your time. It never invents experience: every line it writes traces back to your CV, your profile or an answer you gave.

Scoring is met / partial / gap per requirement, with the evidence quoted from your CV. Must-haves weigh 70%, nice-to-haves 30%.

## What it does

- **Browse jobs.** Every open UAE role it found, in one searchable list, sorted by how well it fits your targets.
- **Add any job.** Paste one from LinkedIn, Bayt or WhatsApp. It stays private to you, and can be scored, tailored and tracked like the rest.
- **Add any company.** Paste a careers link on Connections. If it runs on Greenhouse, Lever, Ashby or SuccessFactors, it joins every scan.
- **Track applications.** A board from Ready to Offer, with notes and CSV export. A week after you submit, Hirely reminds you to follow up and writes the message.
- **Write, never send without you.** Tailored CVs, cover letters and email drafts you review first. Unattended sending exists but is off by default.
- **Prepare.** Interview practice, skill-gap insights and a portfolio built from your own facts.
- **Move fast.** Press Cmd+K (Ctrl+K on Windows) to jump to any page, job or application.

## What's in this repository

| Path | What it is |
| --- | --- |
| `artifacts/web` | Web app: React, Vite, Tailwind, shadcn/ui, Clerk sign-in |
| `artifacts/api-server` | API server: Node, Express 5, Drizzle, OpenAI, Resend |
| `artifacts/mobile` | Android and iOS app: Expo, React Native, expo-router |
| `lib/api-spec` | OpenAPI contract, the single source of truth for the API |
| `lib/api-client-react`, `lib/api-zod` | Generated client hooks and Zod schemas (do not edit by hand) |
| `lib/db` | PostgreSQL schema (Drizzle ORM) |
| `workers/cron` | Optional Cloudflare Worker that hosts the public pages (see its `DEPLOY.md`) |
| `docs` | Mailbox setup, Android Studio and SQL migrations |

## Quick start

Requirements: Node 24, pnpm, and PostgreSQL (Docker works fine).

```bash
git clone https://github.com/Sreehari-Ramesh/hirely.git
cd hirely
pnpm install
cp .env.example .env          # then fill in the keys below
docker run -d --name hirely-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hirely -p 127.0.0.1:5432:5432 postgres:16
set -a; . ./.env; set +a      # load .env so the next command can find the database
pnpm --filter @workspace/db run push
```

Start the API and the web app together:

```bash
pnpm dev
```

Open http://localhost:5175. The API runs on port 8090; set `HIRELY_API_PORT` or `HIRELY_WEB_PORT` to change either.

Mobile: `cd artifacts/mobile && EXPO_PUBLIC_DOMAIN=<api host> EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_... pnpm exec expo start`

### Required keys

| Setting | Where to get it |
| --- | --- |
| `DATABASE_URL` | Your Postgres connection string |
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | Clerk dashboard → API keys |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | OpenAI API key (the base URL defaults to OpenAI) |

The server starts without an AI key; AI features then report that the key is missing.

### Optional features

**Email.** `RESEND_API_KEY` and `RESEND_FROM_EMAIL` turn on manual **Send now**. Unattended sending is opt-in and off by default:

| Setting | Default |
| --- | --- |
| `HIRELY_EMAIL_APPLY_AUTO_SEND` | off; only `true`, `yes`, `on` or `1` turn it on |
| `HIRELY_EMAIL_APPLY_DAILY_CAP` | 20 recruiter emails per user per Gulf-time day |
| `HIRELY_EMAIL_APPLY_MIN_SCORE` | the user's own minimum match score |
| `HIRELY_EMAIL_APPLY_LOG_PATH` | server log only |

Safeguards on the unattended path: a daily cap; a second opening at the same employer or with the same title is skipped; postings with no valid recipient are skipped; manual and automatic sends share one idempotency key per match, so a recruiter is never emailed twice; every send and skip is logged with its reason (never the API key or the CV).

**LinkedIn posts.** With `HIRELY_LINKEDIN_LI_AT` set, the scheduled scan looks for LinkedIn hiring posts that match your profile and emails you the post, the poster's profile and a short DM to send yourself (`HIRELY_LINKEDIN_EMAIL_ME`, on by default when the cookie is set). Auto-DM (`HIRELY_LINKEDIN_AUTO_DM`) is off by default and capped at 5 a day; automated DMs can get a LinkedIn account restricted, so prefer email-me.

**Mailbox drafts.** Gmail and Outlook draft creation needs `TOKEN_ENCRYPTION_KEY` and the OAuth client settings. See `docs/mailbox-setup.md`.

## Development

```bash
pnpm run typecheck                          # all packages
pnpm --filter @workspace/api-server test    # API tests
DATABASE_URL=postgres://.../hirely_test pnpm --filter @workspace/api-server run smoke   # every API route, with a mock AI
pnpm --filter @workspace/api-spec run codegen   # after editing lib/api-spec/openapi.yaml
```

The smoke test needs a separate database whose name ends in `_test`; create its tables first with `pnpm --filter @workspace/db run push`.

Upgrading an existing database: run `pnpm --filter @workspace/db run push`, or apply the new files in `docs/migrations` in order.

Local preview without signing in: `pnpm dev --preview`, then open http://localhost:5174. It uses the account with id 1; set `LOCAL_PREVIEW_USER_ID` to use another. It never runs in production.

**Anyone on the same network can open the preview** while it runs, through your computer's network address, and see that account's CV, profile and matches without signing in. Only run it on a network you trust, and stop it with Ctrl+C when you are done.

## License

MIT. See `LICENSE`.
