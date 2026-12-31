<p align="center">
  <img src="artifacts/web/public/hirely-mark.svg" width="72" alt="">
</p>
<h1 align="center">Hirely</h1>
<p align="center">
  <b>Your job search, on autopilot.</b><br>
  An open-source AI job agent for job seekers in the UAE.
</p>
<p align="center">
  <a href="https://github.com/Sreehari-Ramesh/hirely/actions/workflows/ci.yml"><img src="https://github.com/Sreehari-Ramesh/hirely/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3563f0" alt="MIT license"></a>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-does">What it does</a> ·
  <a href="#your-data">Your data</a> ·
  <a href="#development">Development</a>
</p>

<a href="docs/demo/hirely-demo.mp4?raw=true"><img src="docs/demo/hirely-demo.gif" alt="Hirely scanning career sites, scoring a job against a CV, showing a tailored CV, and tracking the application"></a>

<p align="center"><a href="docs/demo/hirely-demo.mp4?raw=true">Download the video with sound</a> (47 seconds, MP4, 9 MB). The preview above is silent. The person, companies and jobs shown are invented.</p>

Hirely reads UAE employers' career sites at 09:00 and 18:00 Gulf time, scores each opening against your real CV, and prepares an application for the ones worth your time. You approve or skip.

**It never invents experience.** Every line it writes traces back to your CV, your profile or an answer you gave.

## What it does

### Finds jobs

![Hirely home page with the next scan time, new matches and a follow-up reminder](docs/demo/home.webp)

- **Scans career sites** on Greenhouse, Lever, Ashby and SuccessFactors, and searches Workable for your target titles.
- **Adds any company.** Paste its careers link on Connections. If it uses one of those four systems, it joins every scan.
- **Adds any job.** Paste one from LinkedIn, Bayt or WhatsApp. It stays private to you.

### Shows why a job fits

![Score breakdown with each job requirement next to a line from the CV](docs/demo/evidence.webp)

- **Checks each requirement** as met, partial or gap, and quotes the evidence from your CV.
- **Uses a simple formula:** must-haves count for 70%, nice-to-haves for 30%.

### Prepares and tracks applications

![Applications board with ready, submitted, interview and offer columns](docs/demo/applications.webp)

- **Writes** a tailored CV, cover letter, form answers and email drafts for you to review.
- **Tracks** each application from Ready to Offer, with notes and CSV export. A week after you submit, it reminds you to follow up and writes the message.
- **Prepares you** with interview practice, skill-gap insights and a portfolio page.

It doesn't fill in forms on job sites. You submit applications yourself. Sending email without you is possible, but it's off by default.

## Quick start

You need Node 24, pnpm, and PostgreSQL (the steps below use Docker).

**1. Get the code**

```bash
git clone https://github.com/Sreehari-Ramesh/hirely.git
cd hirely
pnpm install
cp .env.example .env
```

**2. Add your keys to `.env`**

| Setting | Where to get it |
| --- | --- |
| `DATABASE_URL` | Your Postgres connection string |
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | Clerk dashboard → API keys |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | OpenAI API key (the base URL defaults to OpenAI) |

The server starts without an AI key; AI features then report that the key is missing.

**3. Create the database**

```bash
docker run -d --name hirely-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hirely -p 127.0.0.1:5432:5432 postgres:16
set -a; . ./.env; set +a      # load .env so the next command can find the database
pnpm --filter @workspace/db run push
```

**4. Start Hirely**

```bash
pnpm dev
```

Open http://localhost:5175. The API runs on port 8090. Set `HIRELY_API_PORT` or `HIRELY_WEB_PORT` to change either.

<details>
<summary><b>Run the mobile app</b></summary>

```bash
cd artifacts/mobile
EXPO_PUBLIC_DOMAIN=<api host> EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_... pnpm exec expo start
```

For Android Studio, see [docs/android-studio.md](docs/android-studio.md).

</details>

## Your data

There is no hosted Hirely service. You run your own copy, with your own keys.

- Your CV, answers and applications are stored in your own database.
- Your CV text is sent to the AI provider you connect, so it can score jobs and write drafts.
- Clerk handles sign-in. Workable receives your target job titles when it's searched. Set `HIRELY_WORKABLE_SEARCH=false` to turn that off.
- Resend, Gmail, Outlook and LinkedIn are used only if you set them up.

## Optional features

<details>
<summary><b>Send email</b></summary>

`RESEND_API_KEY` and `RESEND_FROM_EMAIL` turn on manual **Send now**. Unattended sending is opt-in and off by default:

| Setting | Default |
| --- | --- |
| `HIRELY_EMAIL_APPLY_AUTO_SEND` | off; only `true`, `yes`, `on` or `1` turn it on |
| `HIRELY_EMAIL_APPLY_DAILY_CAP` | 20 recruiter emails per user per Gulf-time day |
| `HIRELY_EMAIL_APPLY_MIN_SCORE` | the user's own minimum match score |
| `HIRELY_EMAIL_APPLY_LOG_PATH` | server log only |

Safeguards on the unattended path: a daily cap; a second opening at the same employer or with the same title is skipped; postings with no valid recipient are skipped; manual and automatic sends share one idempotency key per match, so a recruiter is never emailed twice; every send and skip is logged with its reason (never the API key or the CV).

</details>

<details>
<summary><b>Find LinkedIn hiring posts</b></summary>

With `HIRELY_LINKEDIN_LI_AT` set, the scheduled scan looks for LinkedIn hiring posts that match your profile and emails you the post, the poster's profile and a short DM to send yourself (`HIRELY_LINKEDIN_EMAIL_ME`, on by default when the cookie is set). Auto-DM (`HIRELY_LINKEDIN_AUTO_DM`) is off by default and capped at 5 a day; automated DMs can get a LinkedIn account restricted, so prefer email-me.

</details>

<details>
<summary><b>Save drafts in Gmail or Outlook</b></summary>

Gmail and Outlook draft creation needs `TOKEN_ENCRYPTION_KEY` and the OAuth client settings. See [docs/mailbox-setup.md](docs/mailbox-setup.md).

</details>

## Development

| Path | What it is |
| --- | --- |
| `artifacts/web` | Web app: React, Vite, Tailwind, shadcn/ui, Clerk sign-in |
| `artifacts/api-server` | API server: Node, Express 5, Drizzle, OpenAI, Resend |
| `artifacts/mobile` | Android and iOS app: Expo, React Native, expo-router |
| `lib/api-spec` | OpenAPI contract, the single source of truth for the API |
| `lib/api-client-react`, `lib/api-zod` | Generated client hooks and Zod schemas (do not edit by hand) |
| `lib/db` | PostgreSQL schema (Drizzle ORM) |
| `workers/cron` | Optional Cloudflare Worker that hosts the public pages (see its `DEPLOY.md`) |
| `docs` | Mailbox setup, Android Studio, SQL migrations and the demo video |

```bash
pnpm run typecheck                          # all packages
pnpm --filter @workspace/api-server test    # API tests
DATABASE_URL=postgres://.../hirely_test pnpm --filter @workspace/api-server run smoke   # every API route, with a mock AI
pnpm --filter @workspace/api-spec run codegen   # after editing lib/api-spec/openapi.yaml
```

The smoke test needs a separate database whose name ends in `_test`; create its tables first with `pnpm --filter @workspace/db run push`.

Upgrading an existing database: run `pnpm --filter @workspace/db run push`, or apply the new files in `docs/migrations` in order.

### Preview without signing in

Run `pnpm dev --preview`, then open http://localhost:5174. It uses the account with id 1; set `LOCAL_PREVIEW_USER_ID` to use another. It never runs in production.

**Anyone on the same network can open the preview** while it runs, through your computer's network address, and see that account's CV, profile and matches without signing in. Only run it on a network you trust, and stop it with Ctrl+C when you are done.

## Contributing

Issues and pull requests are welcome. Before you open a pull request, run the typecheck and the API tests above.

Found a security problem? Please [report it privately](https://github.com/Sreehari-Ramesh/hirely/security/advisories/new) instead of opening an issue.

## License

MIT. See [LICENSE](LICENSE), which also credits Jafer Mohammed's original code.
