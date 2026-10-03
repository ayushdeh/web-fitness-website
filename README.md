# Winter Arc-ade

The scoreboard for our step race: 1 Oct to 31 Dec 2026, ₹5,000 each, highest total steps takes the pot.

Built with Next.js 16 (App Router), Tailwind CSS v4 and Motion. Runs on Vercel's free tier with a Neon Postgres database.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no environment variables set, the site runs on **sample data**: the four players (Ayush, Partha, Soumyo and Sandy, a ₹20,000 pot) with made-up steps, workouts and devices, so you can look around straight away. The sample league is in `src/lib/demo.ts`. The footer has a "View as" picker and a time machine for previewing any day of the season.

```bash
npm test
```

runs the checks on the parts that decide money: ranking, the lock window, the audit trail, what phones are allowed to post, and the Google Health and WHOOP syncs. The database tests use an in-process Postgres, so they need no set-up.

## Put it on Vercel

1. Push this folder to a GitHub repository and import it in Vercel.
2. In the project's **Storage** tab, add **Neon Postgres** from the Marketplace. Pick the Singapore region (`vercel.json` already runs the functions in `sin1`, next door) and the Free plan; Neon's optional "Auth" add-on is not needed. When it asks to connect the project, set the **Custom Prefix** to `DATABASE` so the variable is named `DATABASE_URL`: the default prefix, `STORAGE`, produces `STORAGE_URL`, which the site does not read.
3. Under **Settings → Environment Variables**, add:

   | Variable | What it is |
   |---|---|
   | `ADMIN_SECRET` | Your organiser password for `/admin`. 20+ random characters. It also signs login cookies and encrypts tokens, so do not change it mid-season. |
   | `CRON_SECRET` | Any random string. Vercel Cron sends it to `/api/cron/sync` twice a night (23:15 and 01:00 IST) to pull Google Health and WHOOP. |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Only if you use the Google Health route below. |
   | `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` | Optional. Only if a player wears a WHOOP band (see below). |

4. Redeploy (Deployments → the latest one → ⋯ → Redeploy): variables only reach deployments made after they were saved. The tables are created on the first request. `/api/ping` answers `{"ok":true}` once the database is reachable.
5. Open `/admin`, sign in with `ADMIN_SECRET`, and add each player. Every player gets a **personal join link**; send it to them privately. Opening it signs their browser in and shows their phone set-up steps on the **Log** page.

`.env.example` lists the same variables for local development (copy it to `.env.local`).

## Getting steps in

There is no single API that covers everyone, so the site accepts steps six ways. All of them end up in the same table, and every player declares **one** source for the season.

| Route | Who it suits | How it works | Trust |
|---|---|---|---|
| **Google Health API** | Android, Fitbit, Pixel Watch. Possibly iPhone and Garmin too (see below). | The player taps "Connect Google Health" once; the server pulls daily totals from Google, twice a night and (at most every 45 minutes) whenever someone opens the site. Nothing is posted from the phone. | Highest: players never hold a key that can post numbers. |
| **WHOOP API** | WHOOP band wearers. | The player ticks a consent box and taps "Connect WHOOP" once; the server pulls the band's step count per sleep-to-sleep cycle, on the same schedule as Google Health. | Highest, as for Google Health. |
| **Health Auto Export** (iPhone app) | iPhone and Apple Watch; Garmin via Apple Health. | The app posts hourly step counts to `/api/ingest` with the player's key. One-tap set-up links are on the Log page. Automations need the app's Premium tier (about ₹199 a month or ₹699 a year). The set-up exports Step Count only, so workouts are logged by hand. | Medium: the phone posts the numbers. |
| **iOS Shortcut** | iPhone, free. | A Shortcut reads the last 4 days from Health and posts a total per day. The site leaves out the first of those days, because it is only part of a day. More set-up per person. | Medium. |
| **HC Webhook** (Android app) | Android without Google Health. | Reads Health Connect and, on its default "Daily" setting, posts each day's running total. Only looks back 48 hours per sync, so it has to run at least every other day. | Medium. |
| **Typed in** | Anyone, any time. | The Log page's number pad. Marked "manual" and listed in the public ledger. Anything a home-made script posts in the plain `{day, steps}` format is marked the same way. | Lowest: back it with a screenshot. |

Things worth knowing before you tell friends what to install:

- **Strava cannot be used.** Its API has no step counts at all, and its terms (June 2026) forbid showing one user's activities to other users. Workouts for the feed come from the same phone routes as the steps.
- **Garmin's own API is closed** to personal projects. Garmin wearers turn on sharing to Apple Health or Health Connect inside Garmin Connect and then use the iPhone or Android route. They need to open Garmin Connect once a day.
- **iPhones cannot read Health data while locked**, so automatic syncs are opportunistic. The Log page tells players to trigger the sync when they open WhatsApp.
- **Test Google Health first.** Google's developer pages currently say they are "not onboarding new projects", although new personal projects have been reported working. Before relying on it, create a Google Cloud project, enable the Google Health API, add an OAuth "Web application" client with the redirect URI `https://YOUR-DOMAIN/api/google/callback`, set the consent screen to **In production** (in "Testing", tokens expire after 7 days), and connect your own account. If your steps appear, it works. Then check one iPhone user and one Garmin or Samsung user: Google documents that the Google Health app passes Apple Health and Health Connect data through, but nobody has confirmed it independently. The endpoint shapes in `src/lib/google-health.ts` follow Google's v4 reference and have not been run against a live account.
- **WHOOP needs a developer app**, made by a WHOOP member (free, up to 10 users without WHOOP's review). At developer-dashboard.whoop.com create a team and an app with the redirect URL `https://YOUR-DOMAIN/api/whoop/callback`, the privacy policy URL `https://YOUR-DOMAIN/privacy` and the scopes `read:cycles` and `offline`; put its Client ID and Secret in `WHOOP_CLIENT_ID` and `WHOOP_CLIENT_SECRET` and redeploy. WHOOP counts steps per physiological cycle (falling asleep to falling asleep), and a cycle is filed on the day the player wakes up in, as the WHOOP app does; steps after midnight but before bed count for the day before. WHOOP may revise a recent cycle, so unlike a phone it is allowed to lower a finished day inside the lock window. WHOOP's terms ask for the member's explicit consent before their data is shown to others (the consent box records it) and are worth a read before money depends on them. `src/lib/whoop.ts` follows WHOOP's OpenAPI document of October 2026 and has not been run against a live account.
- Paid aggregators (Terra, Junction, ROOK) start at $300 to $900 a month. Not worth it for a friends' pot.

### What keeps it honest

- Days lock 3 days after they end; after that only the organiser can change them (`/admin`), with a reason. The one exception is the set-up period: nothing locks until the end of 11 Oct, so everyone can connect a phone and backfill from 1 Oct (`onboardingEnds` in `src/lib/config.ts`).
- A phone can add late steps to a finished day but cannot lower it. Lowering a finished day needs the organiser. (WHOOP is the exception: its numbers come from WHOOP's servers, which can revise a recent cycle.)
- Days are filed on India time, wherever the phone is. A player who travels may see steps land on the neighbouring day; the total is unaffected.
- Every change to a past day is recorded and shown in the public ledger on the Log page.
- A day of 35,000 steps or more is flagged for proof. So is any hour above 12,000.
- Steps typed by hand into Apple Health or Health Connect are against the rules, but the site can only drop them when the phone app labels them, and most of these routes send plain totals with no label. The screenshot check is what catches them.
- The organiser can mark finished days as verified after checking a screenshot. Do that weekly for everyone, and fully for the top three before paying out.
- Equal totals at the top split the pot. The result is not official until the final sync deadline has passed.
- Final sync deadline: 3 Jan 2027, 23:59 IST.

None of this stops a determined cheat with a phone shaker. The rules page says what happens then.

## Where things are

| Path | What lives there |
|---|---|
| `src/lib/config.ts` | Dates, buy-in, daily goal, lock window. Change the season here. |
| `src/lib/league.ts` | Standings. The only place rank is decided: total steps, descending. |
| `src/lib/game.ts` | The for-fun layer: XP, stickers, bosses, Week Cup, feed. Never touches a step count. |
| `src/lib/coach.ts` | The "what do I do today" sentence and Paisa's lines. |
| `src/lib/ingest.ts` | Parsers for what phones post. |
| `src/lib/store.ts` | Postgres: schema, lock rules, audit trail. |
| `src/lib/google-health.ts` | Google Health OAuth and sync. |
| `src/lib/whoop.ts` | WHOOP OAuth and sync. |
| `src/lib/demo.ts` | The sample league. |
| `src/components/kit/` | Shared components: Paisa, avatars, stickers, bosses, tiles. See them all at `/kit`. |
| `src/app/` | Pages and API routes. |
| `docs/DESIGN.md` | The design specification the site was built from. |

## Not built yet

Reactions and taunts in the feed, streak savers, screenshot uploads (audit over WhatsApp for now), a head-to-head page, and the New Year finale reveal. `docs/DESIGN.md` describes all of them.
