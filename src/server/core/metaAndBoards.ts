import { redis } from '@devvit/web/server';
import type { AitaVerdictOption, MetaGuessResponse } from '../../shared/api';
import { fetchAndCacheDailyAitaCase, type DailyAitaCase } from './aitaLive';
import {
  getRankInfo,
  getUtcDateString,
  hashString,
  rankFromPoints,
} from './routeEngine';
import { getTeamForUser } from './teams';

export const META_SOLVE_POINTS = 15;
export const PATHBREAKER_BONUS_POINTS = 10;
export const MAX_META_GUESSES_PER_DAY = 5;

const CURATED_AITA_CASES: DailyAitaCase[] = [
  {
    title: 'AITA for refusing to swap my window seat on a 9-hour red-eye flight?',
    subredditLabel: 'r/AmITheAsshole',
    fragments: [
      'I booked and paid extra for a specific window seat three months before my overnight flight so I could sleep against the cabin wall.',
      'During boarding, a passenger asked me to move to a middle seat ten rows back so they could sit next to their partner.',
      'I politely declined and explained I paid an upgrade fee specifically for that seat.',
      'They called me selfish loud enough for nearby rows to stare, and the flight attendant asked if I was sure I would not reconsider.',
      'I put my headphones on and kept my seat for the rest of the flight.',
    ],
    answer: 'You are not the A',
    lateHint: 'Paying extra for an assigned seat generally entitles the passenger to keep it.',
    whispers: [
      'Check who paid the reservation fee ahead of time.',
      'A middle seat ten rows back is not an equal swap.',
      'Staying polite while holding a boundary still counts.',
    ],
  },
  {
    title: 'AITA for eating the birthday cake my roommate made for their partner?',
    subredditLabel: 'r/AmITheAsshole',
    fragments: [
      'My roommate spent all Sunday afternoon baking and decorating a custom two-layer chocolate cake in our shared kitchen.',
      'They labeled the cake box with a sticky note saying "DO NOT TOUCH — FOR TOMORROW NIGHT".',
      'I got hungry late at night, sliced a large corner piece out of the middle, and tried to smooth the frosting back over.',
      'The next morning my roommate saw the collapsed frosting and had to scramble to buy a bakery replacement before work.',
      'I told them they were overreacting because there was still plenty of cake left.',
    ],
    answer: 'You are the A',
    lateHint: 'The box had an explicit warning label and was meant for a specific celebration.',
    whispers: [
      'Notice the sticky note left right on the container.',
      'Taking a slice out of a decorated celebration cake ruins the presentation.',
      'Dismissing someone’s effort after ignoring a clear boundary rarely goes well.',
    ],
  },
  {
    title: 'AITA for leaving a group dinner early and only paying for what I ordered?',
    subredditLabel: 'r/AmITheAsshole',
    fragments: [
      'Friends invited me to a birthday dinner at an upscale steakhouse where everyone ordered individually.',
      'While I ordered a salad and sparkling water, several people at the table ordered multiple rounds of cocktails and wagyu appetizers.',
      'Before dessert arrived, I had to leave for an early morning shift and asked the server for my separate check.',
      'I paid for my food, tax, and a 25% tip, then said goodbye to the table.',
      'Later that night, the group chat blew up saying I stuck them with a higher per-person split.',
    ],
    answer: 'You are not the A',
    lateHint: 'Paying in full for your own items plus generous tip is fair when no even-split agreement existed.',
    whispers: [
      'Separate checks were requested before dessert arrived.',
      'No prior agreement was made to subsidize rounds of cocktails.',
      'Leaving a 25% tip on your own tab covers your share cleanly.',
    ],
  },
  {
    title: 'AITA for spoiling the ending of a show after my friend spoiled my movie?',
    subredditLabel: 'r/AmITheAsshole',
    fragments: [
      'Last week, my friend casually texted me the major twist ending to a movie I had been waiting months to see.',
      'When I got upset, they laughed and said I should have watched it on opening night if I cared that much.',
      'Three days later, the season finale of their favorite drama aired while they were stuck at work.',
      'I immediately texted them a screenshot of the final scene and the main character’s fate.',
      'Now they refuse to speak to me and say I ruined a series they watched for four years.',
    ],
    answer: 'You are the A',
    lateHint: 'Retaliating intentionally to ruin a multi-year series escalates the conflict.',
    whispers: [
      'Two wrongs in a group chat rarely cancel each other out.',
      'One spoiler was careless; the second was a deliberate ambush.',
      'Look at the intent behind sending that finale screenshot.',
    ],
  },
];

function resolveRouteScope(
  username: string,
  team: { teamId: string } | null | undefined
): string {
  return team?.teamId ? `team:${team.teamId}` : `solo:${username}`;
}

function getCuratedFallbackMetaForDate(dateStr: string): DailyAitaCase {
  const idx = Math.abs(hashString(`aita:${dateStr}`)) % CURATED_AITA_CASES.length;
  return CURATED_AITA_CASES[idx]!;
}

export async function getMetaForDate(dateStr: string): Promise<DailyAitaCase> {
  const liveCase = await fetchAndCacheDailyAitaCase(dateStr);
  if (liveCase) {
    return {
      ...liveCase,
      subredditLabel: liveCase.subredditLabel || 'r/AmITheAsshole',
    };
  }
  return getCuratedFallbackMetaForDate(dateStr);
}

export async function getWhisperForRunner(
  dateStr: string,
  nodeIndex: number,
  username: string
): Promise<string | null> {
  const meta = await getMetaForDate(dateStr);
  const whispers = meta.whispers ?? [];
  if (whispers.length === 0) return null;
  const idx =
    Math.abs(hashString(`whisper:${dateStr}:${nodeIndex}:${username}`)) %
    whispers.length;
  return whispers[idx] ?? null;
}

function normalizeVerdictGuess(raw: string): AitaVerdictOption | null {
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === 'you are the a' ||
    cleaned === 'yta' ||
    cleaned === 'you are the asshole'
  ) {
    return 'You are the A';
  }
  if (
    cleaned === 'you are not the a' ||
    cleaned === 'nta' ||
    cleaned === 'you are not the asshole'
  ) {
    return 'You are not the A';
  }
  return null;
}

export async function guessMetaAnswer(
  username: string,
  rawGuess: string,
  now = new Date()
): Promise<MetaGuessResponse> {
  const dateStr = getUtcDateString(now);
  const team = await getTeamForUser(username, now);
  const scopeId = resolveRouteScope(username, team);
  const routeKey = `route:${dateStr}:${scopeId}`;
  const metaKey = `route:${dateStr}:${scopeId}:meta`;
  const userKey = `user:${username}`;

  const routeHash = await redis.hGetAll(routeKey);
  const status = routeHash.status || 'active';
  const litCount = Number(routeHash.litCount || '0');
  const metaUnlocked =
    litCount >= 5 || status === 'lit' || status === 'cracked';

  if (!metaUnlocked) {
    return {
      status: 'error',
      correct: false,
      message: 'Light all 5 stations first to unlock the final AITA verdict.',
    };
  }

  const guess = normalizeVerdictGuess(rawGuess);
  if (!guess) {
    return {
      status: 'error',
      correct: false,
      message: 'Choose either "You are the A" or "You are not the A".',
    };
  }

  const existingScore = await redis.zScore(metaKey, username);
  if (typeof existingScore === 'number') {
    const totalSolvers = await redis.zCard(metaKey);
    return {
      status: 'ok',
      correct: true,
      solvedMetaToday: true,
      metaGuessesRemaining: 0,
      metaSolvedByCount: totalSolvers,
      pointsAwarded: 0,
      message: 'You already cracked today’s AITA verdict!',
    };
  }

  const userHash = await redis.hGetAll(userKey);
  const prevLifetime = Number(userHash.lifetime || '0');
  const maxGuessesForRank =
    getRankInfo(prevLifetime).maxMetaGuesses || MAX_META_GUESSES_PER_DAY;
  const lastDay = userHash.lastDay || '';
  const usedToday =
    lastDay === dateStr ? Number(userHash.metaGuessesToday || '0') : 0;

  if (usedToday >= maxGuessesForRank) {
    return {
      status: 'error',
      correct: false,
      solvedMetaToday: false,
      metaGuessesRemaining: 0,
      message: 'No verdict guesses remaining for today’s route.',
    };
  }

  const dailyMeta = await getMetaForDate(dateStr);
  const nextUsed = usedToday + 1;
  const remaining = Math.max(0, maxGuessesForRank - nextUsed);

  if (guess !== dailyMeta.answer) {
    await redis.hSet(userKey, {
      ...userHash,
      lastDay: dateStr,
      metaGuessesToday: String(nextUsed),
    });

    return {
      status: 'ok',
      correct: false,
      solvedMetaToday: false,
      metaGuessesRemaining: remaining,
      pointsAwarded: 0,
      message:
        remaining > 0
          ? `Not the community verdict — ${remaining} guess(es) remaining.`
          : 'Incorrect verdict — no guesses remaining today.',
    };
  }

  const nowMs = now.getTime();
  const priorSolvers = await redis.zCard(metaKey);
  const isPathbreaker = priorSolvers === 0;
  const pointsAwarded =
    META_SOLVE_POINTS + (isPathbreaker ? PATHBREAKER_BONUS_POINTS : 0);

  await redis.zAdd(metaKey, { member: username, score: nowMs });
  if (status === 'lit') {
    await redis.hSet(routeKey, { status: 'cracked' });
  }

  const newLifetime = prevLifetime + pointsAwarded;
  const newRank = rankFromPoints(newLifetime);

  await redis.hSet(userKey, {
    ...userHash,
    lifetime: String(newLifetime),
    rank: newRank,
    lastDay: dateStr,
    metaGuessesToday: String(nextUsed),
  });

  await redis.zAdd(`lb:day:${dateStr}`, { member: username, score: newLifetime });
  await redis.zAdd('lb:all', { member: username, score: newLifetime });

  const totalSolvers = await redis.zCard(metaKey);

  return {
    status: 'ok',
    correct: true,
    solvedMetaToday: true,
    metaGuessesRemaining: remaining,
    metaSolvedByCount: totalSolvers,
    pointsAwarded,
    message: isPathbreaker
      ? `PATHBREAKER! Correct verdict (${dailyMeta.answer})! +${pointsAwarded} pts!`
      : `Verdict cracked (${dailyMeta.answer})! +${pointsAwarded} pts!`,
  };
}