Game Link: Reddit[https://www.reddit.com/r/relayroute_public/s/ujBA8CzV9G]
Demo Link: Youtube[https://youtu.be/clKwwcYXrus]

# Relay Route

A team-based daily relay and deduction game built for Reddit with **Devvit**, **React**, **TypeScript**, **Tailwind CSS**, and **Redis**. Crews of up to 5 runners advance across 5 daily stations by clearing mini-games, unlocking clues for a daily AITA case, and submitting their verdict together.

## Features

- **Signpost Hub & Themes:** Switch between daily route themes and toggle Dawn (`light`) / Night (`dark`) modes.
- **Daily Changes:** Map changes.
- **5-Station Crew Relay:** Create or join a public or private crew (up to 5 members), set relay order, track leg locks and baton handoffs.
- **Station Mini-Games:** Sequence Lock, Signal Path, Pulse Sync, and Code Relay, with a simpler fallback after repeated misses.
- **Daily AITA Verdict:** Lighting stations reveals clues and unlocks the final verdict, with rank-based guess allowances.
- **Ranks & Leaderboards:** Climb from Ticket Holder to Grand Dispatch Legend, unlock achievements, and view daily or all-time standings.
- **Ranks & Difficulty:** Difficulty for games increases as your rank rises (so you never get bored!).
- **Share & Interact:** Share and interact!!!

## Project Structure

- `src/client/game.tsx` — Client shell, theme context, hub, route view, leaderboard, field guide modal
- `src/client/components/TeamLineupScreen.tsx` — Team creation, joining, visibility, relay order
- `src/server/core/teams.ts` — Membership, public crew index, leg locks, baton handoffs
- `src/server/core/redisStore.ts` — Daily route state, validation, scoring, cooldowns

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run local development, or build for production:

   ```bash
   npm run dev
   npm run build
   ```

3. Log in, upload, and playtest with Devvit:

   ```bash
   npx devvit login
   npx devvit upload
   ```
