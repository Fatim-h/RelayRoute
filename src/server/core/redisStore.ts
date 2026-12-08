import { redis } from '@devvit/web/server';
import type {
  AitaVerdictOption,
  LegStartResponse,
  LegSubmitResponse,
  MiniGameId,
  NodeView,
  RouteStatus,
  RouteTodayResponse,
} from '../../shared/api';
import {
  generateServerChallenge,
  sanitizeChallengeForClient,
  validateLegSubmission,
  type LegSubmissionPayload,
  type ServerMiniGameChallenge,
} from './MiniGames';
import { getMetaForDate, getWhisperForRunner } from './metaAndBoards';
import {
  computeRequiredSolvesPerNode,
  getDailyRoutePlan,
  getRankInfo,
  getSecondsUntilNextUtcMidnight,
  getUtcDateString,
  isTailwindWindow,
  STATION_POINTS,
  TOTAL_STATIONS,
} from './routeEngine';
import {
  getTeamForUser,
  getTeamFrontier,
  triggerRepeatedFailureFallback,
} from './teams';

const MIN_COOLDOWN_SECONDS = 3;
const MAX_COOLDOWN_SECONDS = 30;
const REPEATED_FAILURE_FALLBACK_THRESHOLD = 4;
const AITA_OPTIONS: AitaVerdictOption[] = ['You are the A', 'You are not the A'];

const STATION_MINIGAME_POOL: MiniGameId[] = [
  'sequence_lock',
  'signal_path',
  'pulse_sync',
  'code_relay',
];

export { TOTAL_STATIONS } from './routeEngine';

function normalizeRunnerId(raw: string): string {
  return raw.trim();
}

function resolveStationMiniGame(
  planMiniGames: MiniGameId[] | undefined,
  routeNumber: number,
  stationIndex: number
): MiniGameId {
  const configured = planMiniGames?.[stationIndex - 1];
  if (configured) return configured;
  return STATION_MINIGAME_POOL[
    (routeNumber + stationIndex - 1) % STATION_MINIGAME_POOL.length
  ]!;
}

function normalizeCooldownSeconds(rawSeconds: number): number {
  if (!Number.isFinite(rawSeconds)) return MAX_COOLDOWN_SECONDS;
  return Math.max(
    MIN_COOLDOWN_SECONDS,
    Math.min(MAX_COOLDOWN_SECONDS, Math.round(rawSeconds))
  );
}

function formatCooldownLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function resolveRouteScope(
  username: string,
  team: { teamId: string } | null | undefined
): string {
  return team?.teamId ? `team:${team.teamId}` : `solo:${username}`;
}

function routeKey(date: string, scopeId: string) {
  return `route:${date}:${scopeId}`;
}

function nodeKey(date: string, scopeId: string, k: number) {
  return `route:${date}:${scopeId}:node:${k}`;
}

function runnersKey(date: string, scopeId: string, k: number) {
  return `route:${date}:${scopeId}:node:${k}:runners`;
}

function stationFailsKey(date: string, scopeId: string, k: number) {
  return `route:${date}:${scopeId}:node:${k}:fails`;
}

function playersKey(date: string, scopeId: string) {
  return `route:${date}:${scopeId}:players`;
}

function metaKey(date: string, scopeId: string) {
  return `route:${date}:${scopeId}:meta`;
}

function userKey(userId: string) {
  return `user:${userId}`;
}

function instKey(date: string, scopeId: string, k: number, userId: string) {
  return `inst:${date}:${scopeId}:${k}:${userId}`;
}

function cooldownKey(date: string, userId: string) {
  return `cooldown:${date}:${userId}`;
}

function parseStoredChallenge(
  raw: string | undefined
): ServerMiniGameChallenge | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ServerMiniGameChallenge;
  } catch {
    return null;
  }
}

async function getActiveCooldownUntilMs(
  dateStr: string,
  username: string,
  nowMs: number
): Promise<number | null> {
  const raw = await redis.get(cooldownKey(dateStr, username));
  if (!raw) return null;
  const untilMs = Number(raw);
  if (!Number.isFinite(untilMs) || untilMs <= nowMs) {
    return null;
  }
  return untilMs;
}

export async function ensureRouteInitialized(
  dateStr: string,
  scopeId: string,
  yesterdayPlayers = 0
) {
  const key = routeKey(dateStr, scopeId);
  const existingStatus = await redis.hGet(key, 'status');
  const plan = getDailyRoutePlan(dateStr);

  if (!existingStatus) {
    const requiredPerNode = computeRequiredSolvesPerNode(yesterdayPlayers);
    await redis.hSet(key, {
      theme: plan.themeId,
      layoutId: String(plan.layoutId),
      metaId: `meta-${dateStr}`,
      N: String(requiredPerNode),
      status: 'active',
      frontier: '1',
      litCount: '0',
    });

    for (let k = 1; k <= TOTAL_STATIONS; k++) {
      await redis.hSet(nodeKey(dateStr, scopeId, k), {
        solves: '0',
        required: String(requiredPerNode),
        litAt: '',
        completedBy: '',
      });
    }
  }

  return plan;
}

export async function buildRouteTodayResponse(
  rawUsername: string,
  now = new Date()
): Promise<RouteTodayResponse> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const rawTeam = await getTeamForUser(username, now);
  const scopeId = resolveRouteScope(username, rawTeam);

  const plan = await ensureRouteInitialized(dateStr, scopeId, 0);
  const dailyMeta = await getMetaForDate(dateStr);

  const routeHash = await redis.hGetAll(routeKey(dateStr, scopeId));
  const status = (routeHash.status as RouteStatus) || 'active';
  const requiredPerNode = Number(routeHash.N || '1');

  const [ranAnyLegTodayRaw, userHash, metaSolvers, cooldownUntilMs] =
    await Promise.all([
      redis.zScore(playersKey(dateStr, scopeId), username),
      redis.hGetAll(userKey(username)),
      redis.zRange(metaKey(dateStr, scopeId), 0, -1),
      getActiveCooldownUntilMs(dateStr, username, nowMs),
    ]);

  const frontier = rawTeam
    ? await getTeamFrontier(dateStr, rawTeam.teamId)
    : Number(routeHash.frontier || '1');

  const nodes: NodeView[] = [];
  let ranFrontierNode = false;
  let litCount = 0;
  const revealedParts: string[] = [];

  for (let k = 1; k <= TOTAL_STATIONS; k++) {
    const nHash = await redis.hGetAll(nodeKey(dateStr, scopeId, k));
    const solves = Number(nHash.solves || '0');
    const required = Number(nHash.required || String(requiredPerNode));
    const lit = Boolean(nHash.litAt || '') || (rawTeam ? k < frontier : false);
    if (lit) {
      litCount += 1;
    }

    const runnerEntries = await redis.zRange(
      runnersKey(dateStr, scopeId, k),
      0,
      2
    );
    const totalRunners = await redis.zCard(runnersKey(dateStr, scopeId, k));
    const runnerScore = await redis.zScore(
      runnersKey(dateStr, scopeId, k),
      username
    );
    if (k === frontier && typeof runnerScore === 'number') {
      ranFrontierNode = true;
    }

    const fragment = lit ? dailyMeta.fragments[k - 1] : undefined;
    if (fragment) {
      revealedParts.push(fragment);
    }

    nodes.push({
      index: k,
      name: plan.stations[k - 1] ?? `Station ${k}`,
      miniGame: resolveStationMiniGame(plan.miniGames, plan.routeNumber, k),
      solves,
      required,
      lit,
      ...(fragment ? { fragment } : {}),
      runners: runnerEntries.map((entry) => ({ userId: entry.member })),
      extraRunnerCount: Math.max(0, totalRunners - runnerEntries.length),
    });
  }

  const tailwindActive =
    isTailwindWindow(now) && status === 'active' && litCount < TOTAL_STATIONS;

  const lifetimePoints = Number(userHash.lifetime || '0');
  const rankInfo = getRankInfo(lifetimePoints);
  const streak = Number(userHash.streak || '0');
  const lastDay = userHash.lastDay || '';
  const metaGuessesUsedToday =
    lastDay === dateStr ? Number(userHash.metaGuessesToday || '0') : 0;
  const solvedMetaToday = metaSolvers.some(
    (m: { member: string }) => m.member === username
  );
  const pathbreakerUsername = metaSolvers[0]?.member ?? null;
  const cooldownSecondsRemaining = cooldownUntilMs
    ? Math.max(1, Math.ceil((cooldownUntilMs - nowMs) / 1000))
    : 0;

  return {
    status,
    routeNumber: plan.routeNumber,
    theme: plan.themeId,
    themeLabel: plan.themeLabel,
    layoutId: plan.layoutId,
    totalStations: TOTAL_STATIONS,
    frontier,
    litCount,
    secondsUntilReset: getSecondsUntilNextUtcMidnight(now),
    tailwindActive,
    metaUnlocked:
      litCount >= TOTAL_STATIONS || status === 'lit' || status === 'cracked',
    metaSolvedByCount: metaSolvers.length,
    lateHintRevealed: now.getUTCHours() >= 21 && metaSolvers.length === 0,
    lateHintText:
      now.getUTCHours() >= 21 && metaSolvers.length === 0
        ? dailyMeta.lateHint
        : undefined,
    pathbreakerUsername,
    aitaChallenge: {
      title: dailyMeta.title,
      subredditLabel: dailyMeta.subredditLabel || 'r/AmITheAsshole',
      revealedParts,
      totalParts: TOTAL_STATIONS,
      options: AITA_OPTIONS,
    },
    nodes,
    team: rawTeam as RouteTodayResponse['team'],
    me: {
      username,
      ranAnyLegToday: typeof ranAnyLegTodayRaw === 'number',
      ranFrontierNode,
      metaGuessesRemaining: Math.max(
        0,
        rankInfo.maxMetaGuesses - metaGuessesUsedToday
      ),
      solvedMetaToday,
      lifetimePoints,
      streak,
      rank: rankInfo.title,
      cooldownUntilMs,
      cooldownSecondsRemaining,
    },
  };
}

export async function startLegForUser(
  rawUsername: string,
  requestedNodeIndex: number,
  now = new Date()
): Promise<LegStartResponse> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const [userHash, team] = await Promise.all([
    redis.hGetAll(userKey(username)),
    getTeamForUser(username, now),
  ]);
  const scopeId = resolveRouteScope(username, team);
  const plan = await ensureRouteInitialized(dateStr, scopeId, 0);
  const routeHash = await redis.hGetAll(routeKey(dateStr, scopeId));

  const status = routeHash.status || 'active';
  const frontier = team
    ? await getTeamFrontier(dateStr, team.teamId)
    : Number(routeHash.frontier || '1');
  const miniGame = resolveStationMiniGame(
    plan.miniGames,
    plan.routeNumber,
    frontier
  );
  const nodeName = plan.stations[frontier - 1] ?? `Station ${frontier}`;

  const points = Number(userHash.lifetime || '0');
  const rankInfo = getRankInfo(points);
  const skillProfile = {
    rank: rankInfo.title,
    points,
  };

  const fallbackChallenge = sanitizeChallengeForClient(
    generateServerChallenge(
      dateStr,
      frontier,
      username,
      miniGame,
      false,
      skillProfile
    )
  );

  const activeCooldownUntil = await getActiveCooldownUntilMs(
    dateStr,
    username,
    nowMs
  );
  if (activeCooldownUntil) {
    const remainingSec = Math.max(
      1,
      Math.ceil((activeCooldownUntil - nowMs) / 1000)
    );
    return {
      status: 'error',
      message: `${rankInfo.title} solo cooldown active (${remainingSec}s remaining). Call to rally crewmates to skip waiting!`,
      legToken: '',
      nodeIndex: frontier,
      nodeName,
      miniGame,
      seed: 0,
      difficulty: 1,
      challenge: fallbackChallenge,
    };
  }

  if (status !== 'active') {
    return {
      status: 'error',
      message: 'Today’s route is no longer active.',
      legToken: '',
      nodeIndex: frontier,
      nodeName,
      miniGame,
      seed: 0,
      difficulty: 1,
      challenge: fallbackChallenge,
    };
  }

  if (requestedNodeIndex !== frontier) {
    return {
      status: 'error',
      message: `Only frontier Station ${frontier} is open right now.`,
      legToken: '',
      nodeIndex: frontier,
      nodeName,
      miniGame,
      seed: 0,
      difficulty: 1,
      challenge: fallbackChallenge,
    };
  }

  const iKey = instKey(dateStr, scopeId, frontier, username);
  const existingInst = await redis.hGetAll(iKey);
  const wrongCount = Number(existingInst.wrongCount || '0');
  const simpler = existingInst.simpler === '1';

  let serverChallenge = parseStoredChallenge(existingInst.challengeJson);
  if (!serverChallenge || String(serverChallenge.kind) !== String(miniGame)) {
    serverChallenge = generateServerChallenge(
      dateStr,
      frontier,
      username,
      miniGame,
      simpler,
      skillProfile
    );
  }

  const startedAt = nowMs;
  const seed =
    ((plan.routeNumber * 97 + frontier * 31 + (nowMs % 10000)) % 9000) + 1000;

  await redis.hSet(iKey, {
    seed: `${dateStr}:${scopeId}:${frontier}:${username}`,
    startedAt: String(startedAt),
    wrongCount: String(wrongCount),
    simpler: simpler ? '1' : '0',
    challengeJson: JSON.stringify(serverChallenge),
  });
  await redis.expire(iKey, 60 * 60 * 48);

  return {
    status: 'ok',
    legToken: `${dateStr}:${scopeId}:${frontier}:${username}:${seed}`,
    nodeIndex: frontier,
    nodeName,
    miniGame,
    seed,
    difficulty: Math.min(3, Math.ceil(frontier / 2)),
    simpler,
    wrongCount,
    startedAt,
    challenge: sanitizeChallengeForClient(serverChallenge),
  };
}

export async function submitLegForUser(
  rawUsername: string,
  payload: LegSubmissionPayload & { nodeIndex: number },
  now = new Date()
): Promise<LegSubmitResponse> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const [userHash, team] = await Promise.all([
    redis.hGetAll(userKey(username)),
    getTeamForUser(username, now),
  ]);
  const scopeId = resolveRouteScope(username, team);
  const plan = await ensureRouteInitialized(dateStr, scopeId, 0);
  const routeHash = await redis.hGetAll(routeKey(dateStr, scopeId));

  const status = routeHash.status || 'active';
  const frontier = team
    ? await getTeamFrontier(dateStr, team.teamId)
    : Number(routeHash.frontier || '1');

  const points = Number(userHash.lifetime || '0');
  const rankInfo = getRankInfo(points);
  const skillProfile = {
    rank: rankInfo.title,
    points,
  };

  const activeCooldownUntil = await getActiveCooldownUntilMs(
    dateStr,
    username,
    nowMs
  );
  if (activeCooldownUntil) {
    const remainingSec = Math.max(
      1,
      Math.ceil((activeCooldownUntil - nowMs) / 1000)
    );
    return {
      status: 'error',
      correct: false,
      message: `${rankInfo.title} solo cooldown active (${remainingSec}s remaining). Call to rally crewmates to skip waiting!`,
      nodeLit: false,
      pointsAwarded: 0,
    };
  }

  if (status !== 'active') {
    return {
      status: 'error',
      correct: false,
      message: 'Today’s route is no longer active.',
      nodeLit: false,
      pointsAwarded: 0,
    };
  }

  if (payload.nodeIndex !== frontier) {
    return {
      status: 'error',
      correct: false,
      message: `Station ${payload.nodeIndex} is not the active frontier.`,
      nodeLit: false,
      pointsAwarded: 0,
    };
  }

  const iKey = instKey(dateStr, scopeId, frontier, username);
  const inst = await redis.hGetAll(iKey);
  if (!inst.startedAt) {
    return {
      status: 'error',
      correct: false,
      message: 'Start the leg first before submitting.',
      nodeLit: false,
      pointsAwarded: 0,
    };
  }

  const miniGame = resolveStationMiniGame(
    plan.miniGames,
    plan.routeNumber,
    frontier
  );
  let wrongCount = Number(inst.wrongCount || '0');
  let simpler = inst.simpler === '1';

  const activeChallenge =
    parseStoredChallenge(inst.challengeJson) ??
    generateServerChallenge(
      dateStr,
      frontier,
      username,
      miniGame,
      simpler,
      skillProfile
    );

  const isCorrect = validateLegSubmission(activeChallenge, payload);

  if (!isCorrect) {
    wrongCount += 1;
    const simplerAvailable = wrongCount >= 3;
    if (simplerAvailable && !simpler) {
      simpler = true;
    }

    const fKey = stationFailsKey(dateStr, scopeId, frontier);
    const totalStationFails = await redis.incrBy(fKey, 1);
    await redis.expire(fKey, 60 * 60 * 36);

    const nextFullChallenge = generateServerChallenge(
      dateStr,
      frontier,
      username,
      miniGame,
      simpler,
      skillProfile
    );

    let fallbackTriggered = false;
    if (
      team &&
      team.members.length > 1 &&
      totalStationFails >= REPEATED_FAILURE_FALLBACK_THRESHOLD
    ) {
      fallbackTriggered = await triggerRepeatedFailureFallback(
        team.teamId,
        frontier,
        now
      );
      if (fallbackTriggered) {
        await redis.del(fKey);
      }
    }

    await redis.hSet(iKey, {
      wrongCount: String(wrongCount),
      simpler: simpler ? '1' : '0',
      challengeJson: JSON.stringify(nextFullChallenge),
    });
    await redis.expire(iKey, 60 * 60 * 48);

    return {
      status: 'ok',
      correct: false,
      message: fallbackTriggered
        ? `Repeated misses on Station ${frontier} — opened baton fallback for teammates!`
        : simpler
          ? 'Not quite — switched to the simpler version.'
          : wrongCount >= 3
            ? 'Not quite — simpler version available.'
            : 'Not quite — try again!',
      nodeLit: false,
      pointsAwarded: 0,
      newChallenge: sanitizeChallengeForClient(nextFullChallenge),
    };
  }

  await redis.del(stationFailsKey(dateStr, scopeId, frontier));
  await redis.zAdd(runnersKey(dateStr, scopeId, frontier), {
    member: username,
    score: nowMs,
  });
  await redis.del(iKey);
  await redis.zAdd(playersKey(dateStr, scopeId), {
    member: username,
    score: nowMs,
  });

  const isSinglePlayer = !team || team.members.length <= 1;
  const soloCooldownSec = normalizeCooldownSeconds(rankInfo.cooldownSeconds);

  let nextCooldownUntilMs: number | undefined;
  if (isSinglePlayer) {
    nextCooldownUntilMs = nowMs + soloCooldownSec * 1000;
    await redis.set(cooldownKey(dateStr, username), String(nextCooldownUntilMs));
    await redis.expire(
      cooldownKey(dateStr, username),
      Math.max(60, soloCooldownSec * 2)
    );
  }

  const nKey = nodeKey(dateStr, scopeId, frontier);
  const nodeHash = await redis.hGetAll(nKey);
  const required = Number(nodeHash.required || routeHash.N || '1');
  const nextSolves = await redis.hIncrBy(nKey, 'solves', 1);

  let nodeLit = false;
  let fragmentRevealed: string | undefined;
  let pointsAwarded = 0;

  if (nextSolves >= required && !nodeHash.litAt) {
    nodeLit = true;
    pointsAwarded = STATION_POINTS + rankInfo.stationPointBonus;
    await redis.hSet(nKey, {
      litAt: String(nowMs),
      completedBy: username,
    });

    const newLitCount = Math.min(
      TOTAL_STATIONS,
      Number(routeHash.litCount || '0') + 1
    );
    if (frontier < TOTAL_STATIONS) {
      await redis.hSet(routeKey(dateStr, scopeId), {
        frontier: String(frontier + 1),
        litCount: String(newLitCount),
      });
      if (team) {
        await redis.set(
          `team:${dateStr}:${team.teamId}:frontier`,
          String(frontier + 1)
        );
      }
    } else {
      await redis.hSet(routeKey(dateStr, scopeId), {
        litCount: String(TOTAL_STATIONS),
        status: 'lit',
      });
      if (team) {
        await redis.set(
          `team:${dateStr}:${team.teamId}:frontier`,
          String(TOTAL_STATIONS)
        );
      }
    }

    const dailyMeta = await getMetaForDate(dateStr);
    fragmentRevealed = dailyMeta.fragments[frontier - 1];
  }

  const uKey = userKey(username);
  const prevLifetime = Number(userHash.lifetime || '0');
  const prevStreak = Number(userHash.streak || '0');
  const lastDay = userHash.lastDay || '';
  const isNewDay = lastDay !== dateStr;

  const yesterdayDate = getUtcDateString(new Date(nowMs - 86_400_000));
  let nextStreak = prevStreak;
  if (lastDay === dateStr) {
    nextStreak = Math.max(1, prevStreak);
  } else if (lastDay === yesterdayDate) {
    nextStreak = prevStreak + 1;
  } else {
    nextStreak = 1;
  }

  const newLifetime = prevLifetime + pointsAwarded;
  const updatedRankInfo = getRankInfo(newLifetime);

  await redis.hSet(uKey, {
    lifetime: String(newLifetime),
    streak: String(nextStreak),
    lastDay: dateStr,
    rank: updatedRankInfo.title,
    metaGuessesToday: isNewDay ? '0' : userHash.metaGuessesToday || '0',
  });

  await redis.zAdd(`lb:day:${dateStr}`, { member: username, score: newLifetime });
  await redis.zAdd('lb:all', { member: username, score: newLifetime });

  const whisper =
    (await getWhisperForRunner(dateStr, frontier, username)) ?? undefined;

  const cooldownLabel = formatCooldownLabel(soloCooldownSec);

  return {
    status: 'ok',
    solved: true,
    correct: true,
    message: nodeLit
      ? isSinglePlayer
        ? `Station ${frontier} lit! +${pointsAwarded} pts (${updatedRankInfo.title}) • ${cooldownLabel} solo cooldown.`
        : `Station ${frontier} lit! +${pointsAwarded} pts (${updatedRankInfo.title}) • Baton passed!`
      : isSinglePlayer
        ? `Leg complete! ${cooldownLabel} solo cooldown started.`
        : `Leg complete! Baton passed to your crew!`,
    nodeLit,
    pointsAwarded,
    ...(fragmentRevealed ? { fragmentRevealed } : {}),
    ...(whisper ? { whisper } : {}),
    ...(nextCooldownUntilMs ? { cooldownUntilMs: nextCooldownUntilMs } : {}),
  };
}

export async function resetTodayScoringForTesting(
  rawUsername: string,
  now = new Date()
): Promise<{ date: string; reset: boolean }> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const team = await getTeamForUser(username, now);
  const scopeId = resolveRouteScope(username, team);

  const keysToDelete: string[] = [
    routeKey(dateStr, scopeId),
    playersKey(dateStr, scopeId),
    metaKey(dateStr, scopeId),
    cooldownKey(dateStr, username),
    `lb:day:${dateStr}`,
  ];

  for (let k = 1; k <= TOTAL_STATIONS; k++) {
    keysToDelete.push(
      nodeKey(dateStr, scopeId, k),
      runnersKey(dateStr, scopeId, k),
      stationFailsKey(dateStr, scopeId, k),
      instKey(dateStr, scopeId, k, username)
    );
  }

  for (const key of keysToDelete) {
    await redis.del(key);
  }

  const uKey = userKey(username);
  const uHash = await redis.hGetAll(uKey);
  if (Object.keys(uHash).length > 0) {
    await redis.hSet(uKey, {
      ...uHash,
      metaGuessesToday: '0',
    });
  }

  await ensureRouteInitialized(dateStr, scopeId, 0);
  return { date: dateStr, reset: true };
}