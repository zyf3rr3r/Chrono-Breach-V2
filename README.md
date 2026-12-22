# CHRONO//BREACH V2

Single-file HTML/canvas game with an optional TypeScript/Express cloud API for anonymous pilot profiles, recoverable cloud saves, and global score, Titan Champion, and Paradox Conqueror leaderboards. The current game includes resumable Titan-build Endless Mode, five-boss Convergence encounters, the Paradox Sovereign, Eternal Breach progression, and New Game+.

## Play locally

Serve the repository root with a static server, for example `python -m http.server 8080`, and open http://localhost:8080. Keep `assets/` beside `index.html`. Both fonts and their licenses are included. Set `window.CHRONO_API_URL = ''` in `config.js` to use local saves and scores exclusively.

Select **Play** to fly the training course or skip to the Outer Rim. **Flight manual** lets you replay the lesson without affecting your ship, score or upgrades. On phones, turn to landscape for flight.

**Settings → Low power · 30 FPS** limits rendering to 30 frames per second, reduces particles and glow, and caps canvas resolution at one pixel per CSS pixel. Combat still updates 60 times per second. Each device remembers its own setting.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Aim and fire | Aim and hold left click | Right stick |
| Dash | Space | Dash |
| Tactical skill | E | Tactical button |
| Time skill | Q with full energy | Time skill button |
| Pause | Escape | Pause button |

Each sector has four waves and a boss. Clearing any of the first four sectors earns one upgrade for the next launch. A boss retry restores your build at the start of that fight. Defeating Chronos Titan earns a Titan Core and lets you take that ship into Endless mode.

In **Endless**, each cycle ends with a group of bosses, starting with two and building up to five. Each boss has its own health bar. Defeat all five to face the Paradox Sovereign. **Retry convergence** or **Retry Sovereign** restores the fight in the current tab. Closing the tab loses that checkpoint. **Restart Endless** starts the first cycle with your saved Titan build. After a Sovereign victory, **Ascend** ends the run and **Defy the End** carries the ship and score into Eternal Breach.

The map shows the best score for each sector. The leaderboard keeps the best run per pilot. Sector scores and clear times start over at launch. The game pauses on loss of focus or when portrait orientation blocks the touch controls.

## Optional local API

1. Install Node.js 20+ and create a PostgreSQL database.
2. Run `npm --prefix server install`.
3. Copy `server/.env.example` to `server/.env`, then set `DATABASE_URL`, two different random peppers, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and `CORS_ORIGINS=http://localhost:8080`.
4. Set `window.CHRONO_API_URL = 'http://localhost:3000'` in `config.js`.
5. Start the API with `npm --prefix server run dev` and serve this directory with any static HTTP server on port 8080.

The game remains fully playable from local storage when the API is unavailable. Cloud writes are stored in a browser outbox and replayed after connectivity returns.

Creating a pilot imports the latest local save. Queued guest scores are submitted separately with unique event IDs. Recovery switches to an existing pilot and keeps the previous save, pending runs, records and Titan build in a separate local backup under `chronoPilotBackup:<pilot id>`. Keep a copy of your recovery code outside the browser. Clearing site data deletes local backups and unsent changes.

## Render + Neon

1. Create a free Neon Postgres project and copy its pooled connection URL.
2. Create a Render Blueprint from this repository; `render.yaml` configures the free API service under `server/`.
3. Set `DATABASE_URL` to the Neon URL, choose a strong `ADMIN_PASSWORD`, and set `CORS_ORIGINS` to the final Vercel origin plus the Render API origin, comma-separated and without trailing slashes (for example, `https://your-game.vercel.app,https://your-api.onrender.com`). Keep generated secrets stable or existing credentials will be invalidated.
4. Deploy. Startup applies the SQL migrations in `server/drizzle/` before listening, and `/health` verifies database connectivity.

## Vercel

1. Put the deployed Render URL in `config.js`, without a trailing slash.
2. Import this repository into Vercel as a static project. `vercel.json` contains the required static configuration.
3. After Vercel assigns its production URL, ensure that exact origin is present in Render's `CORS_ORIGINS` and redeploy the API.

Never put `DATABASE_URL`, `SESSION_PEPPER`, or `RECOVERY_PEPPER` in `config.js` or Vercel.

## Admin CMS

Open `https://YOUR-SERVICE.onrender.com/admin` and sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`. The Render-hosted console can:

- Search and inspect cloud pilot accounts and recent runs.
- Add or remove credits, Chrono Shards, and Titan Cores with a required reason.
- Change callsigns, unlocked sectors, Titan Core status, suspension, and leaderboard visibility.
- Revoke all active sessions for a pilot.
- Publish, unpublish, and categorize live in-game announcements.
- Review an immutable audit trail of administrator actions.

Admin economy/progression changes increment the profile revision. Stale offline saves are rejected in favor of the administrator-updated cloud profile, preventing grants from being overwritten when a player reconnects.

## Verify

The browser suite needs Node.js 20+ and an installed Chrome browser. Set `CHROME_PATH` for another Chromium executable. Tests intercept all game requests and use disposable browser contexts. No API keys or running server are needed.

```bash
npm install --prefix tests --no-save --package-lock=false playwright-core
node --test tests/game.test.cjs
```

To check the API, install the server dependencies and run the following commands.

```bash
npm --prefix server test
npm --prefix server audit --omit=dev
```

Set `TEST_DATABASE_URL` to a disposable Postgres database to enable the API integration suite. Without it, database-destructive integration tests are skipped.
