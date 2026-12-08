Game Link: Reddit[https://www.reddit.com/r/relayroute_public/s/ujBA8CzV9G]
Demo Link: Youtube[https://youtu.be/clKwwcYXrus]

# Relay Route

**Relay Route** is a daily 5-station co-op relay and deduction game for Reddit, built on Devvit (`@devvit/web/server`) with Redis-backed state and a React pixel-art client. Crews of up to **5 runners** work together each UTC day to clear station mini-games, uncover fragments of a daily **r/AmITheAsshole (AITA)** story, and crack the community verdict.

---

## Table of Contents

1. [Core Gameplay Loop](#1-core-gameplay-loop--relay-mechanics)
2. [Ranks, Perks & Progression](#2-ranks-perks--progression)
3. [Station Mini-Games](#3-station-mini-games)
4. [Achievements & Shareable Standings](#4-achievements--shareable-standings)
5. [Guest Profiles & State Isolation](#5-guest-profiles-identity--state-isolation)
6. [Fallbacks & Resilience](#6-fallbacks--resilience)
7. [Getting Started](#7-getting-started)
8. [Project Structure](#8-project-structure)
9. [Build & Troubleshooting](#9-build--troubleshooting)

---

## 1. Core Gameplay Loop & Relay Mechanics

- **Daily 5-station route:** Each UTC day (`getUtcDateString(now)`) has a 5-station route (`TOTAL_STATIONS = 5`) and a daily AITA case (`getMetaForDate(dateStr)`).
- **Crews of up to 5:** Players create or join a crew (`MAX_TEAM_MEMBERS = 5`). Crews are **Public** (listed in open crews) or **Private** (join by team code, e.g. `T-...`).
- **Custom relay order:** Members can reorder the sequence (`POST /api/team/order`), stored in `team:<teamId>:order`.
- **Baton hand-off:** At the frontier station, the baton goes to a runner based on the ordered roster and the previous leg's runner (`getAssignedRunnerForLeg`).
- **Baton fallback timeout:** If the assigned runner hasn't claimed the frontier within **5 minutes** (`BATON_FALLBACK_TIMEOUT_MS`), any teammate can step in so the route never deadlocks.
- **Live leg lock:** Starting a leg (`POST /api/leg/start`) sets a temporary lock (`team:<date>:<teamId>:active_leg`, TTL `120s`) so two teammates can't run the same leg at once.
- **Cooldowns & rally:** Completing a leg advances the frontier, reveals AITA story parts, and starts a personal cooldown (`cooldownSecondsRemaining`). **Call to Rally** hands momentum to teammates.
- **Final verdict:** When all 5 stations are lit, runners guess **`You are the A`** or **`You are not the A`** (`POST /api/meta/guess`). Aliases such as `yta`, `nta`, `you are the asshole`, and `you are not the asshole` are accepted.
- **Scoring:** Solving the verdict awards `META_SOLVE_POINTS = 15`. The **first solver** on a scoped route (`priorSolvers === 0`) earns an extra `PATHBREAKER_BONUS_POINTS = 10` (25 total).

---

## 2. Ranks, Perks & Progression

Players earn **lifetime points** across legs and verdicts and climb **8 ranks**. Higher ranks give bigger station bonuses, more daily verdict guesses, and shorter cooldowns.

| # | Rank | Min Points | Station Bonus | Verdict Guesses | Cooldown | Tier |
|---|------|-----------:|--------------:|----------------:|---------:|-----:|
| 1 | Grand Dispatch Legend | 2500+ | +10 pts | 8 | 3s | 4 |
| 2 | Express Captain | 1200+ | +7 pts | 7 | 6s | 3 |
| 3 | Line Conductor | 650+ | +5 pts | 7 | 10s | 3 |
| 4 | Signal Chief | 350+ | +4 pts | 6 | 14s | 2 |
| 5 | Switch Operator | 175+ | +3 pts | 6 | 18s | 2 |
| 6 | Relay Runner | 75+ | +2 pts | 5 | 22s | 1 |
| 7 | Platform Scout | 25+ | +1 pt | 5 | 26s | 1 |
| 8 | Ticket Holder | 0+ | +0 pts | 5 | 30s | 0 |

- **Dynamic guess cap:** `guessMetaAnswer` reads `getRankInfo(prevLifetime).maxMetaGuesses`, falling back to `MAX_META_GUESSES_PER_DAY = 5`.
- **Leaderboards:** **Today** (`lb:day:<dateStr>`) and **All-Time** (`lb:all`), shown as a podium plus runner list.

---

## 3. Station Mini-Games

Each station draws from 4 mini-game types (`STATION_MINIGAME_POOL`), resolved by `resolveStationMiniGame(planMiniGames, routeNumber, stationIndex)`.

| ID | Name | Mechanic | Tag |
|----|------|----------|-----|
| `sequence_lock` | Sequence Lock | Solve the pattern / tap the nodes in the required order | `PATTERN` |
| `signal_path` | Signal Path | Steer from start to goal while avoiding blocked tiles | `GRID` |
| `pulse_sync` | Pulse Sync | Hit `PULSE` the required number of times inside the moving green zone | `TIMING` |
| `code_relay` | Code Relay | Enter digits (1–9) that reach the target sum | `LOGIC` |

### Difficulty & pacing

- **Station progression (1 → 5):** Each cleared station reveals a story fragment and builds toward the verdict unlock.
- **Variation:** Route number and station index decide which mini-game appears, so crews see different mechanics across legs and days.
- **Rank-driven forgiveness:** Higher ranks get shorter cooldowns (30s → 3s) and more verdict guesses (5 → 8).
- **Late hints:** After all fragments are revealed, a finite number of guesses applies. Wrong guesses decrement attempts, and late hints (`lateHint` / `lateHintRevealed`) and runner whispers (`whispers`) help when unlocked.

---

## 4. Achievements & Shareable Standings

Five core achievements appear in the Achievements view (`unlocked/5` on the hub signpost):

1. **Active Runner:** run a leg today (`ranAnyLegToday`) or earn lifetime points.
2. **Streak Runner:** reach a `3+` day streak.
3. **Pathbreaker:** be the first to crack the daily verdict (`pathbreakerUsername`).
4. **Line Conductor milestone:** `650+` lifetime points.
5. **Grand Dispatch milestone:** `2500+` lifetime points.

Unlocks trigger `AchievementUnlockedPopup`. Players can open `ShareStandingsCard` from the header (`SHARE!!!`), from Achievements, or automatically after cracking the verdict. The copied comment is spoiler-free.

---

## 5. Guest Profiles, Identity & State Isolation

- **Guest identity:** Requests include guest headers via `withGuestHeaders(..., guestIdRef.current)` so guests keep a consistent runner identity across `/api/route/today`, `/api/leg/*`, `/api/meta/guess`, `/api/leaderboard`, and `/api/team/*`. Names are formatted with `formatRunnerHandle(username)`.
- **Scoped Redis keys:** Route state, lit counts, completion sets, and verdict solver sets are scoped by date and scope (`team:<teamId>` on a crew, `solo:<username>` when solo), e.g. `route:<dateStr>:<scopeId>` and `route:<dateStr>:<scopeId>:meta`.
- **Leaving a crew:** `leaveTeamForUser` clears membership, releases any active leg lock, resets the user's leg progress, and cleans up empty team keys.

---

## 6. Fallbacks & Resilience

| Area | Fallback |
|------|----------|
| AITA case | `getMetaForDate` tries `fetchAndCacheDailyAitaCase(dateStr)`; on `null`/failure it picks from `CURATED_AITA_CASES` via `hashString('aita:' + dateStr)` and defaults `subredditLabel` to `r/AmITheAsshole`. |
| Whispers | `getWhisperForRunner` returns `null` if none exist, else a deterministic whisper per date, node, and user. |
| Baton | After 5 minutes idle, `batonTimedOut` becomes `true` and any crewmate can claim the leg. |
| Stale leg locks | `getActiveTeamLeg` deletes locks older than `ACTIVE_LEG_TTL_SECONDS` (`120s`). |
| Team frontier | If `team:<date>:<teamId>:frontier` is unset, `getTeamFrontier` falls back to `route:<dateStr>:team:<teamId>` (default `1`) and persists it. |
| Relay order | `resolveOrderedUsernames` uses valid `customOrder` entries first, then appends remaining members alphabetically. |
| Avatars | `CrewRunnerPortrait` falls back to a deterministic SVG portrait if the Snoovatar fails to load. |
| Theme | `useAppTheme` falls back to `dark` mode and the `midnight_subway` palette if `localStorage` is unavailable. |
| Audio | If autoplay of `/subway_passing.mp3` is blocked, the hub shows `[♪ TAP] AUDIO` and unlocks on the next interaction. |
| Polling | Errors in `loadRoute`, `fetchLatestTeam`, `fetchPublicTeams`, and `loadLeaderboard` are caught without crashing the shell. |

---

## 7. Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run locally, or build for production:

   ```bash
   npm run dev
   npm run build
   ```

3. Log in, upload, and playtest with Devvit:

   ```bash
   npx devvit login
   npx devvit upload
   ```

---

## 8. Project Structure

- `src/client/game.tsx` — client shell, theme context, hub signpost, route view, leaderboard, Field Guide modal
- `src/client/components/TeamLineupScreen.tsx` — team creation, joining, visibility, relay order
- `src/server/core/teams.ts` — membership, public crew index, leg locks, baton hand-offs
- `src/server/core/redisStore.ts` — daily route state, validation, scoring, cooldowns
- `src/server/core/aitaAndBoards.ts` — AITA case fetching and curated fallbacks

---

## 9. Build & Troubleshooting

- **Single source of truth for constants:** Export shared constants like `TOTAL_STATIONS` from one module and re-export where needed (e.g. `rollover.ts` importing from `redisStore.ts`), with no duplicate local declarations.
- **Typecheck and build:** After changing server, shared, or client modules, run your TypeScript check and `vite build` to catch import and type mismatches early.
