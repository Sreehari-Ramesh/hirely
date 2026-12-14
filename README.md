# Hirely

Hirely is an AI job agent for job seekers in the UAE. Twice a day, at 09:00 and 18:00 Gulf time, it reads public Greenhouse, Lever and Ashby career boards, scores every opening against your real CV, and prepares a tailored application for the ones worth your time. It never invents experience: every line it writes traces back to your CV, your profile or an answer you gave.

Scoring is met / partial / gap per requirement, with the evidence quoted from your CV. Must-haves weigh 70%, nice-to-haves 30%.

## What's in this repository

| Path | What it is |
| --- | --- |
| `artifacts/web` | Web app: React, Vite, Tailwind, Clerk sign-in |
| `artifacts/api-server` | API server: Node, Express 5, Drizzle, OpenAI, Resend |
| `artifacts/mobile` | Android and iOS app: Expo, React Native, expo-router |
| `lib/api-spec` | OpenAPI contract, the single source of truth for the API |
| `lib/api-client-react`, `lib/api-zod` | Generated client hooks and Zod schemas (do not edit by hand) |
| `lib/db` | PostgreSQL schema (Drizzle ORM) |
| `workers/cron` | Optional Cloudflare Worker that triggers the scheduled scans |
| `docs` | Mailbox setup, Android Studio, Cloudflare deploy notes and SQL migrations |

## Quick start

Requirements: Node 24, pnpm, and PostgreSQL (Docker works fine).

```bash
pnpm install
cp .env.example .env          # then fill in the keys below
docker run -d --name hirely-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hirely -p 5432:5432 postgres:16
pnpm --filter @workspace/db run push
```

Run the API and the web app in two terminals:

```bash
set -a; . ./.env; set +a; PORT=8080 pnpm --filter @workspace/api-server run dev
set -a; . ./.env; set +a; PORT=5173 BASE_PATH=/ pnpm --filter @workspace/web run dev
```

Open http://localhost:5173. The web dev server proxies `/api` to port 8080.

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
pnpm --filter @workspace/api-spec run codegen   # after editing lib/api-spec/openapi.yaml
```

Local preview without signing in: start the API with `LOCAL_PREVIEW_USER_ID=<user id>` and the web app with `VITE_LOCAL_PREVIEW=1`. It only answers requests from this machine and never runs in production.

## License

MIT. See `LICENSE`.
