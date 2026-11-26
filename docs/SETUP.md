# Setting up Zora

Everything Zora needs to run for real, in order. Settings go in **Vercel → Project → Settings → Environment Variables** (and in `.env.local` for local work). **Redeploy after changing any setting.**

Never put a secret in a variable whose name starts with `NEXT_PUBLIC_`: those are visible in the browser.

## 1. Supabase (required)

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor** → run every file in [`supabase/migrations`](../supabase/migrations) **in order**, from `0001_profiles.sql` to the highest number. Each one is safe to run once.
3. **Authentication → URL Configuration**
   - **Site URL**: your live address, e.g. `https://how-far-gules.vercel.app` (no trailing slash).
   - **Redirect URLs**: `https://<your-site>/**` and `http://localhost:3000/**`.
4. **Authentication → Sign In / Providers**
   - **Email**: “Confirm email” is **off** (Zora signs people straight in).
   - **Google** (optional): turn on and paste the client ID/secret from Google Cloud. In Google Cloud the only authorised redirect URI is `https://<your-project>.supabase.co/auth/v1/callback`.
5. Upgrade to **Pro** before real customers rely on it (free projects pause after a quiet week and have no backups).

| Variable | Where | Secret |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` key | No (row-level security protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → `service_role` key | **Yes**. Server only: sign-up, reminders, account deletion, webhooks |
| `NEXT_PUBLIC_APP_URL` | Your live address, e.g. `https://how-far-gules.vercel.app` | No |

The URL and key are also read from `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and from Vite-style names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_ANON_KEY`.

## 2. Calls – LiveKit (required for real calls)

1. Create a project at [cloud.livekit.io](https://cloud.livekit.io).
2. **Settings → API Keys**: copy the URL, key and secret.
3. Optional, for automatic attendance: **Settings → Webhooks** → `https://<your-site>/api/livekit/webhook`.

| Variable | Secret |
|---|---|
| `LIVEKIT_URL` (`wss://….livekit.cloud`) | No |
| `LIVEKIT_API_KEY` | **Yes** |
| `LIVEKIT_API_SECRET` | **Yes** |

Calls only work for rooms that belong to a meeting or booking, so made-up links can’t run up the bill.

## 3. Email (free)

Use a Zora Gmail with an **app password** (Google Account → Security → 2-Step Verification on → App passwords). About 500 emails a day.

| Variable | Value | Secret |
|---|---|---|
| `SMTP_USER` | the Gmail address | No |
| `SMTP_PASS` | the 16-letter app password | **Yes** |
| `EMAIL_FROM` | `Zora <that Gmail address>` | No |
| `SMTP_HOST`, `SMTP_PORT` | leave empty for Gmail | No |

Alternative: `RESEND_API_KEY` (needs your own domain).

## 4. Reminder timer (free)

1. Add `CRON_SECRET`: a long random word. **Secret.**
2. At [cron-job.org](https://cron-job.org) create a job every **15 minutes** for
   `https://<your-site>/api/cron/reminders?secret=<CRON_SECRET>`.

Confirmations go out on booking; this timer sends the reminders 1 day, 1 hour and 10 minutes before.

## 5. Telegram reminders (free, optional)

1. In Telegram, message **@BotFather** → `/newbot`.
2. Add `TELEGRAM_BOT_TOKEN` (**secret**) and `TELEGRAM_BOT_NAME` (the bot’s username without `@`).
3. Redeploy, then open `https://<your-site>/api/telegram/setup?secret=<CRON_SECRET>` once.

## 6. Phone alerts (free)

Alerts on the phone's own screen work with no keys to create: run migration `0021_push_alerts.sql` and make sure `SUPABASE_SERVICE_ROLE_KEY` is set. The server makes its signing keys on first use and the app sends alerts itself.

- Each person turns them on once per device: the "Get alerts on this phone" card on the Meetings screen.
- iPhone: add Zora to the home screen first (Share, Add to Home Screen), then open it from the icon.
- Optional: set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` to use your own keys.
- Optional: a Supabase database webhook on insert into `notifications`, POSTing to `/api/push/webhook` with header `x-howfar-secret: <CRON_SECRET>`, also delivers alerts raised while nobody has the app open (for example "starts in 10 minutes" from pg_cron).

## 7. AI

Pick one. Set a monthly spending limit with the provider.

| Variable | Notes | Secret |
|---|---|---|
| `OPENROUTER_API_KEY` | Free models, picked automatically | **Yes** |
| `OPENROUTER_MODEL` | Optional: force one model | No |
| `ANTHROPIC_API_KEY` | Claude. Used instead of OpenRouter when set | **Yes** |

### Notes on phones (optional)

Zora takes call notes on computers for free. To take them on phones too, add a Groq key:

| Variable | Notes | Secret |
|---|---|---|
| `GROQ_API_KEY` | From console.groq.com. Each phone's own speech is sent in 20-second pieces to be written down | **Yes** |
| `GROQ_STT_MODEL` | Optional. Defaults to `whisper-large-v3-turbo` | No |

Without the key nothing is recorded or sent, and phones simply don't add to the notes.

## 8. Optional

| Variable | What for |
|---|---|
| `TERMII_API_KEY`, `TERMII_SENDER_ID` | Paid automatic WhatsApp/SMS. Leave empty to use free one-tap WhatsApp |
| `AUDIUS_APP_NAME` | Name shown to Audius for in-call music |
| `JAMENDO_CLIENT_ID` | Optional. Free key from developer.jamendo.com — adds Jamendo songs to in-call music |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | Optional. Free app at developer.spotify.com — turns on Spotify search in "Just for me" (Apple Music search works with no key) |

## 9. Deploy

1. [vercel.com/new](https://vercel.com/new) → import the repository, keep the default build settings.
2. Add the settings above, then **Deploy**. Every push to `main` redeploys.
3. **Settings → Deployment Protection**: make sure the production address isn’t behind Vercel login, or Google sign-in will land on a Vercel page.

## Keeping costs safe

Set a monthly limit in the Anthropic Console, keep Supabase’s spend cap on, and check LiveKit usage weekly. The server also rate-limits AI, sign-ups, invites and broadcasts.
