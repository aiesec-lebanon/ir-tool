<img src="public/brand/ir-tool-icon.svg" alt="" width="64">

# AIESEC IR Tool

LCs and MCs of AIESEC keep every promise they make to IR partners abroad, and see what those partnerships produce.

- **Network:** every IR partner on one map. The closer to the middle, the more recent the last conversation.
- **Follow-ups:** each has one owner and one day, and shows when it is late.
- **LCs:** an MC sees all its LCs on one page.
- **Insights:** late follow-ups, active IR partners, EPs sent and conversations.
- **Bug reports:** anyone can send one from the account menu, with a picture. Your IM team reads them in the tool.
- **Import and download:** paste your sheet to start, take everything out as CSV.

## Who can use it

You sign in with your AIESEC account. You change your own office and read everything below it.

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
pnpm install
pnpm demo
```

Open http://localhost:5173 in Chrome, Edge or Firefox. An invented AIESEC runs next to it, so you need no account and can sign in as anyone. For IR partners with conversations, run `pnpm seed` in a second window.

### With your AIESEC account

1. Add `http://localhost:3000/api/auth/callback` to the callback addresses of your app at AIESEC.
2. Copy `.env.example` to `.env` and fill in all four.

   | Name | What it is |
   | --- | --- |
   | `AIESEC_CLIENT_ID`, `AIESEC_CLIENT_SECRET` | Your app at AIESEC, for signing in |
   | `GIS_SERVICE_TOKEN` | Reads offices and numbers from GIS. Used only on the server |
   | `SESSION_SECRET` | Signs the session cookie. At least 32 random characters |
3. Name your MC in `OPEN_TO` and `RUN_BY` in `cloudflare.config.ts`, as EXPA spells it. The MCP, MCVP oGX, MCVP IM and MCM IM of `RUN_BY` get the bug reports.
4. Run `pnpm dev` and open http://localhost:3000.

A file `.dev.vars` wins over `.env`: delete it if you have one.

| Command | Does |
| --- | --- |
| `pnpm demo` | Starts the app with an invented AIESEC |
| `pnpm seed` | Fills the running demo with invented conversations |
| `pnpm dev` | Starts the app with the real AIESEC, on port 3000 |
| `pnpm check` | Types, lint and tests |
| `pnpm e2e` | Walks through the app in a browser. Once before: `pnpm exec playwright install chromium` |
| `pnpm build` | Builds the app |

## Put it online

The tool runs on [Cloudflare](https://workers.cloudflare.com)'s free plan. Every office gets its own database.

1. Add `https://<your address>/api/auth/callback` to the callback addresses of your app at AIESEC.
2. In `cloudflare.config.ts`, name the MCs that may use it in `OPEN_TO` and yours in `RUN_BY`. Put your own address into `domains`, or leave that list empty to use the one from `workers.dev`.
3. Write the secrets into `.secrets.production`. Git ignores the file.

   ```bash
   SESSION_SECRET=<openssl rand -hex 32>
   AIESEC_CLIENT_ID=...
   AIESEC_CLIENT_SECRET=...
   GIS_SERVICE_TOKEN=...
   ```
4. Check that EXPA answers as expected: with `GIS_SERVICE_TOKEN` in `.env`, run `pnpm expa:check <EXPA office ID of your MC>`.
5. Deploy.

   ```bash
   pnpm cf auth login
   pnpm cf deploy --secrets-file .secrets.production
   ```
6. Keep the secrets in a password manager and delete the file.

`pnpm deploy:staging` puts a second copy online, with its own data and secrets, to try things first.

To release later versions from GitHub, run **Release** under Actions. It uses the environment `production`: let only `main` use it, and give it the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` and the variable `APP_URL`.

## Privacy

Notes are read by the office that wrote them and the teams above it, and by nobody else. Bug reports are read by the MC that runs the tool and go after a year. The tool stores no EXPA token, sets one cookie and uses no trackers.
