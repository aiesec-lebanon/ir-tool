# AIESEC IR Tool

LCs and MCs of AIESEC keep every promise they make to partners abroad, and see what those partnerships produce.

- **Network:** every partner on one map. The closer to the middle, the more recent the last conversation.
- **Follow-ups:** each has one owner and one day, and shows when it is late.
- **LCs:** an MC sees all its LCs on one page.
- **Insights:** late follow-ups, active partners, EPs sent and conversations.
- **Import and download:** paste your sheet to start, take everything out as CSV.

## Who can use it

You sign in with EXPA. You change your own office and read everything below it.

| Position in EXPA | Reads | Changes |
| --- | --- | --- |
| LCP or LCVP | Their LC | Their LC |
| Any MC position | Their MC and its LCs | Their MC |
| Region | Its MCs and their LCs | Nothing |
| AIESEC International | Every MC and LC | Nothing |

Everyone else can sign in but sees no office.

Three pages are open to all: `/how-it-works` has a guide for each role, with a PDF, `/status` says whether the tool works, and `/privacy` what it keeps. Inside, the **?** at the top explains the page you are on.

## Run it on your computer

You need [Node](https://nodejs.org) 22.18 or newer and [pnpm](https://pnpm.io/installation) 12.

```bash
cp .dev.vars.example .dev.vars
pnpm install
pnpm dev
```

Open http://localhost:5173 in Chrome, Edge or Firefox. A fake EXPA with invented people runs next to it, so you can sign in as anyone. For partners with conversations, run `pnpm seed` in a second window.

| Command | Does |
| --- | --- |
| `pnpm dev` | Starts the app and the fake EXPA |
| `pnpm seed` | Fills the running app with invented conversations |
| `pnpm check` | Types, lint and tests |
| `pnpm e2e` | Walks through the app in a browser. Once before: `pnpm exec playwright install chromium` |
| `pnpm build` | Builds the app |

## Put it online

The tool runs on [Cloudflare](https://workers.cloudflare.com)'s free plan. Every office gets its own database.

1. Add `https://<your address>/auth/callback` to your app in EXPA.
2. Name the MCs that may use it in `OPEN_TO` in `cloudflare.config.ts`.
3. Write the secrets into `.secrets.production`. Git ignores the file.

   ```bash
   SESSION_SECRET=<openssl rand -hex 32>
   EXPA_CLIENT_ID=...
   EXPA_CLIENT_SECRET=...
   EXPA_SERVICE_TOKEN=...
   ```
4. Check that EXPA answers as expected: put `EXPA_SERVICE_TOKEN` into `.secrets.expa` and run `pnpm expa:check <EXPA office ID of your MC>`.
5. Deploy.

   ```bash
   pnpm cf auth login
   pnpm cf deploy --secrets-file .secrets.production
   ```
6. Keep the secrets in a password manager and delete the file.

`pnpm deploy:staging` puts a second copy online, with its own data and secrets, to try things first.

To release later versions from GitHub, run **Release** under Actions. It uses the environment `production`: let only `main` use it, and give it the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` and the variable `APP_URL`.

## Privacy

Notes are read by the office that wrote them and the teams above it, and by nobody else. The tool stores no EXPA token, sets one cookie and uses no trackers.
