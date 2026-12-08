import { redis } from '@devvit/web/server';
import type {
  ActiveTeamLegLock,
  PublicTeamSummary,
  TeamInfo,
  TeamResponse,
} from '../../shared/api';
import { getUtcDateString, hashString } from './routeEngine';

export const MAX_TEAM_MEMBERS = 5;
const ACTIVE_LEG_TTL_SECONDS = 120;
export const BATON_FALLBACK_TIMEOUT_MS = 5 * 60 * 1000;
const PUBLIC_TEAMS_KEY = 'teams:public';

function normalizeRunnerId(raw: string): string {
  return raw.trim();
}

function resolveTeamRouteScope(teamId: string): string {
  return `team:${teamId}`;
}

function resolveSoloRouteScope(username: string): string {
  return `solo:${username}`;
}

function teamMetaKey(teamId: string) {
  return `team:${teamId}`;
}

function teamMembersKey(teamId: string) {
  return `team:${teamId}:members`;
}

function teamOrderKey(teamId: string) {
  return `team:${teamId}:order`;
}

function userTeamKey(username: string) {
  return `user:${username}:team`;
}

function teamActiveLegKey(date: string, teamId: string) {
  return `team:${date}:${teamId}:active_leg`;
}

function teamLegCompletionsKey(date: string, teamId: string) {
  return `team:${date}:${teamId}:leg_completions`;
}

function teamFrontierWindowKey(date: string, teamId: string) {
  return `team:${date}:${teamId}:frontier_window`;
}

function teamFrontierKey(date: string, teamId: string) {
  return `team:${date}:${teamId}:frontier`;
}

function userTeamLegKey(date: string, username: string) {
  return `user:${date}:${username}:team_leg`;
}

export async function resetUserLegProgressOnLeave(
  rawUsername: string,
  now = new Date(),
  previousTeamId?: string | null
): Promise<void> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const soloScope = resolveSoloRouteScope(username);
  const ops: Promise<unknown>[] = [
    redis.del(userTeamLegKey(dateStr, username)),
    redis.zRem(`route:${dateStr}:${soloScope}:players`, [username]),
  ];
  if (previousTeamId) {
    const prevScope = resolveTeamRouteScope(previousTeamId);
    ops.push(redis.zRem(`route:${dateStr}:${prevScope}:players`, [username]));
  }
  await Promise.all(ops);
}

export async function syncUserAcrossTeamLeg(
  rawUsername: string,
  teamId: string,
  now = new Date()
): Promise<number> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const frontier = await getTeamFrontier(dateStr, teamId);
  await redis.set(userTeamLegKey(dateStr, username), String(frontier));
  return frontier;
}

async function syncPublicTeamIndex(
  teamId: string,
  isPublic: boolean,
  memberCount: number,
  scoreMs = Date.now()
): Promise<void> {
  if (isPublic && memberCount > 0 && memberCount < MAX_TEAM_MEMBERS) {
    await redis.zAdd(PUBLIC_TEAMS_KEY, { member: teamId, score: scoreMs });
  } else {
    await redis.zRem(PUBLIC_TEAMS_KEY, [teamId]);
  }
}

function resolveOrderedUsernames(
  memberUsernames: string[],
  customOrder?: string[]
): string[] {
  const cleanedMembers = memberUsernames
    .map((u) => normalizeRunnerId(u))
    .filter(Boolean);
  const memberSet = new Set(cleanedMembers);
  const ordered: string[] = [];

  for (const u of customOrder ?? []) {
    const trimmed = normalizeRunnerId(u);
    if (trimmed && memberSet.has(trimmed) && !ordered.includes(trimmed)) {
      ordered.push(trimmed);
    }
  }

  const remaining = cleanedMembers
    .filter((u) => !ordered.includes(u))
    .sort((a, b) => a.localeCompare(b));

  return [...ordered, ...remaining];
}

async function getStoredTeamOrder(teamId: string): Promise<string[]> {
  const raw = await redis.get(teamOrderKey(teamId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export async function getTeamFrontier(
  dateStr: string,
  teamId: string
): Promise<number> {
  const raw = await redis.get(teamFrontierKey(dateStr, teamId));
  const parsed = Number(raw || '0');
  if (parsed >= 1) return parsed;

  const scope = resolveTeamRouteScope(teamId);
  const routeHash = await redis.hGetAll(`route:${dateStr}:${scope}`);
  const fallback = Math.max(1, Number(routeHash.frontier || '1'));
  await redis.set(teamFrontierKey(dateStr, teamId), String(fallback));
  return fallback;
}

export function getAssignedRunnerForLeg(
  memberUsernames: string[],
  nodeIndex: number,
  previousRunnerUsername?: string | null,
  customOrder?: string[]
): string | null {
  const orderedIds = resolveOrderedUsernames(memberUsernames, customOrder);
  if (orderedIds.length === 0) return null;

  const baseIdx = Math.max(0, nodeIndex - 1) % orderedIds.length;
  let assigned = orderedIds[baseIdx]!;

  if (
    orderedIds.length > 1 &&
    previousRunnerUsername &&
    assigned === previousRunnerUsername
  ) {
    assigned = orderedIds[(baseIdx + 1) % orderedIds.length]!;
  }

  return assigned;
}

async function getOrInitFrontierSinceMs(
  dateStr: string,
  teamId: string,
  frontier: number,
  nowMs: number
): Promise<number> {
  const wKey = teamFrontierWindowKey(dateStr, teamId);
  const existing = await redis.hGetAll(wKey);
  if (
    Number(existing.nodeIndex || '0') === frontier &&
    Number(existing.sinceMs || '0') > 0
  ) {
    return Number(existing.sinceMs);
  }

  await redis.hSet(wKey, {
    nodeIndex: String(frontier),
    sinceMs: String(nowMs),
  });
  await redis.expire(wKey, 60 * 60 * 36);
  return nowMs;
}

export async function triggerRepeatedFailureFallback(
  teamId: string,
  frontier: number,
  now = new Date()
): Promise<boolean> {
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  await redis.del(teamActiveLegKey(dateStr, teamId));
  await redis.hSet(teamFrontierWindowKey(dateStr, teamId), {
    nodeIndex: String(frontier),
    sinceMs: String(nowMs - BATON_FALLBACK_TIMEOUT_MS),
  });
  await redis.expire(teamFrontierWindowKey(dateStr, teamId), 60 * 60 * 36);
  return true;
}

export async function getActiveTeamLeg(
  dateStr: string,
  teamId: string,
  nowMs = Date.now()
): Promise<ActiveTeamLegLock | null> {
  const raw = await redis.get(teamActiveLegKey(dateStr, teamId));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as ActiveTeamLegLock;
    if (!parsed?.username || typeof parsed.nodeIndex !== 'number') {
      return null;
    }
    if (nowMs - Number(parsed.startedAt || 0) > ACTIVE_LEG_TTL_SECONDS * 1000) {
      await redis.del(teamActiveLegKey(dateStr, teamId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function claimTeamLegLock(
  rawUsername: string,
  nodeIndex: number,
  now = new Date()
): Promise<TeamInfo> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const team = await requireTeamForUser(username, now);

  const existingLock = await getActiveTeamLeg(dateStr, team.teamId, nowMs);
  if (existingLock && existingLock.username !== username) {
    throw new Error(
      `Teammate u/${existingLock.username} is currently playing Station ${existingLock.nodeIndex}. Wait for them to finish.`
    );
  }

  const completions = await redis.hGetAll(
    teamLegCompletionsKey(dateStr, team.teamId)
  );
  const prevLegRunner =
    nodeIndex > 1 ? (completions[String(nodeIndex - 1)] ?? null) : null;

  const assignedRunner = getAssignedRunnerForLeg(
    team.members.map((m) => m.username),
    nodeIndex,
    prevLegRunner,
    team.customOrder
  );

  const frontierSinceMs = await getOrInitFrontierSinceMs(
    dateStr,
    team.teamId,
    nodeIndex,
    nowMs
  );
  const batonTimedOut = nowMs - frontierSinceMs >= BATON_FALLBACK_TIMEOUT_MS;

  if (assignedRunner && assignedRunner !== username && !batonTimedOut) {
    const waitSec = Math.max(
      1,
      Math.ceil((BATON_FALLBACK_TIMEOUT_MS - (nowMs - frontierSinceMs)) / 1000)
    );
    throw new Error(
      `Relay baton for Station ${nodeIndex} belongs to u/${assignedRunner}. Any teammate can take over in ${waitSec}s if they aren't available.`
    );
  }

  const lockPayload: ActiveTeamLegLock = {
    username,
    nodeIndex,
    startedAt: nowMs,
  };

  await redis.set(
    teamActiveLegKey(dateStr, team.teamId),
    JSON.stringify(lockPayload)
  );
  await redis.expire(
    teamActiveLegKey(dateStr, team.teamId),
    ACTIVE_LEG_TTL_SECONDS
  );

  return team;
}

export async function releaseTeamLegLock(
  rawUsername: string,
  now = new Date()
): Promise<void> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) return;

  const existingLock = await getActiveTeamLeg(dateStr, teamId, now.getTime());
  if (!existingLock || existingLock.username === username) {
    await redis.del(teamActiveLegKey(dateStr, teamId));
  }
}

export async function recordTeamLegCompletion(
  rawUsername: string,
  nodeIndex: number,
  now = new Date()
): Promise<void> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) return;

  const nextLeg = nodeIndex + 1;

  await redis.hSet(teamLegCompletionsKey(dateStr, teamId), {
    [String(nodeIndex)]: username,
  });
  await redis.set(teamFrontierKey(dateStr, teamId), String(nextLeg));
  await redis.hSet(teamFrontierWindowKey(dateStr, teamId), {
    nodeIndex: String(nextLeg),
    sinceMs: String(nowMs),
  });
  await redis.expire(teamFrontierWindowKey(dateStr, teamId), 60 * 60 * 36);
  await releaseTeamLegLock(username, now);

  const memberEntries = await redis.zRange(teamMembersKey(teamId), 0, -1);
  await Promise.all(
    memberEntries.map((entry) =>
      redis.set(userTeamLegKey(dateStr, entry.member), String(nextLeg))
    )
  );
}

export async function setTeamOrder(
  rawUsername: string,
  orderedUsernames: string[],
  now = new Date()
): Promise<TeamResponse> {
  const username = normalizeRunnerId(rawUsername);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) {
    throw new Error('You are not in a team.');
  }

  const memberEntries = await redis.zRange(teamMembersKey(teamId), 0, -1);
  const currentMembers = memberEntries.map((e) => e.member);
  const resolved = resolveOrderedUsernames(currentMembers, orderedUsernames);

  await redis.set(teamOrderKey(teamId), JSON.stringify(resolved));
  const team = await getTeamForUser(username, now);
  return {
    team,
    message: `Updated relay order: ${resolved.map((u) => `u/${u}`).join(' → ')}`,
  };
}

export async function getTeamForUser(
  rawUsername: string,
  now = new Date()
): Promise<TeamInfo | null> {
  const username = normalizeRunnerId(rawUsername);
  const nowMs = now.getTime();
  const dateStr = getUtcDateString(now);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) return null;

  const meta = await redis.hGetAll(teamMetaKey(teamId));
  if (!meta.id && !meta.name) {
    await redis.del(userTeamKey(username));
    await redis.zRem(PUBLIC_TEAMS_KEY, [teamId]);
    await resetUserLegProgressOnLeave(username, now, teamId);
    return null;
  }

  const [memberEntries, activeLeg, completions, frontier, storedOrder] =
    await Promise.all([
      redis.zRange(teamMembersKey(teamId), 0, -1),
      getActiveTeamLeg(dateStr, teamId, nowMs),
      redis.hGetAll(teamLegCompletionsKey(dateStr, teamId)),
      getTeamFrontier(dateStr, teamId),
      getStoredTeamOrder(teamId),
    ]);

  const teamScope = resolveTeamRouteScope(teamId);
  const members = await Promise.all(
    memberEntries.map(async (entry) => {
      const ranLegToday =
        typeof (await redis.zScore(
          `route:${dateStr}:${teamScope}:players`,
          entry.member
        )) === 'number';
      const userHash = await redis.hGetAll(`user:${entry.member}`);
      return {
        username: entry.member,
        joinedAt: entry.score,
        ranLegToday,
        lifetimePoints: Number(userHash.lifetime || '0'),
      };
    })
  );

  const customOrder = resolveOrderedUsernames(
    members.map((m) => m.username),
    storedOrder
  );

  const prevRunner =
    frontier > 1 ? (completions[String(frontier - 1)] ?? null) : null;
  const frontierSinceMs = await getOrInitFrontierSinceMs(
    dateStr,
    teamId,
    frontier,
    nowMs
  );
  const batonTimedOut = nowMs - frontierSinceMs >= BATON_FALLBACK_TIMEOUT_MS;

  const assignedRunnerForFrontier = batonTimedOut
    ? null
    : getAssignedRunnerForLeg(
        members.map((m) => m.username),
        frontier,
        prevRunner,
        customOrder
      );

  const legsCompletedToday = members.filter((m) => m.ranLegToday).length;
  const isPublic = meta.isPublic !== '0';

  return {
    teamId,
    name: meta.name || `Crew ${teamId}`,
    createdBy: meta.createdBy || username,
    isPublic,
    customOrder,
    members,
    legsCompletedToday,
    activeLeg,
    assignedRunnerForFrontier,
  };
}

export async function requireTeamForUser(
  rawUsername: string,
  now = new Date()
): Promise<TeamInfo> {
  const username = normalizeRunnerId(rawUsername);
  const team = await getTeamForUser(username, now);
  if (!team) {
    throw new Error(
      `You must start or join a ${MAX_TEAM_MEMBERS}-member team before playing.`
    );
  }
  return team;
}

export async function createTeamForUser(
  rawUsername: string,
  rawName: string,
  isPublic = true,
  now = new Date()
): Promise<TeamResponse> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const existingTeamId = await redis.get(userTeamKey(username));
  if (existingTeamId) {
    throw new Error(
      'You are already in a team. Leave your current team first.'
    );
  }

  const cleanedName = rawName.trim().slice(0, 32) || `${username}'s Crew`;
  const positiveHash = Math.abs(
    hashString(`${dateStr}:${username}:${now.getTime()}`)
  );
  const teamId = `t-${positiveHash.toString(36)}`;
  const joinedAt = now.getTime();
  const publicFlag = Boolean(isPublic);

  await redis.hSet(teamMetaKey(teamId), {
    id: teamId,
    name: cleanedName,
    createdBy: username,
    createdAt: String(joinedAt),
    isPublic: publicFlag ? '1' : '0',
  });

  await redis.zAdd(teamMembersKey(teamId), {
    member: username,
    score: joinedAt,
  });

  await redis.set(teamOrderKey(teamId), JSON.stringify([username]));
  await redis.set(userTeamKey(username), teamId);
  await syncPublicTeamIndex(teamId, publicFlag, 1, joinedAt);
  await syncUserAcrossTeamLeg(username, teamId, now);

  const team = await getTeamForUser(username, now);
  return {
    team,
    message: `Created ${publicFlag ? 'public' : 'private'} team "${cleanedName}".`,
  };
}

export async function joinTeamForUser(
  rawUsername: string,
  rawTeamId: string,
  now = new Date()
): Promise<{ team: TeamInfo; message: string }> {
  const username = normalizeRunnerId(rawUsername);
  const existingTeamId = await redis.get(userTeamKey(username));
  if (existingTeamId) {
    throw new Error(
      'You are already in a team. Leave your current team first.'
    );
  }

  const teamId = rawTeamId.trim().toLowerCase();
  if (!teamId) {
    throw new Error('Enter a valid team code.');
  }

  const tKey = teamMetaKey(teamId);
  const meta = await redis.hGetAll(tKey);
  if (!meta || !meta.name) {
    throw new Error('Team not found.');
  }

  const mKey = teamMembersKey(teamId);
  const currentSize = await redis.zCard(mKey);
  if (currentSize >= MAX_TEAM_MEMBERS) {
    throw new Error(
      `That crew is already full (${MAX_TEAM_MEMBERS}/${MAX_TEAM_MEMBERS} members).`
    );
  }

  await redis.zAdd(mKey, { member: username, score: Date.now() });
  await redis.set(userTeamKey(username), teamId);

  const nextSize = currentSize + 1;
  const isPublic = meta.isPublic !== '0';
  await syncPublicTeamIndex(teamId, isPublic, nextSize);
  const syncedLeg = await syncUserAcrossTeamLeg(username, teamId, now);

  const team = await getTeamForUser(username, now);
  if (!team) {
    throw new Error('Failed to load joined team.');
  }

  return {
    team,
    message: `Joined crew "${team.name}" on Leg ${syncedLeg}!`,
  };
}

export async function setTeamVisibility(
  rawUsername: string,
  isPublic: boolean,
  now = new Date()
): Promise<TeamResponse> {
  const username = normalizeRunnerId(rawUsername);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) {
    throw new Error('You are not in a team.');
  }

  const meta = await redis.hGetAll(teamMetaKey(teamId));
  if (!meta || !meta.name) {
    throw new Error('Team not found.');
  }

  const publicFlag = Boolean(isPublic);
  await redis.hSet(teamMetaKey(teamId), {
    isPublic: publicFlag ? '1' : '0',
  });

  const memberCount = await redis.zCard(teamMembersKey(teamId));
  await syncPublicTeamIndex(teamId, publicFlag, memberCount);

  const team = await getTeamForUser(username, now);
  return {
    team,
    message: `Team is now ${publicFlag ? 'public (listed)' : 'private (code only)'}.`,
  };
}

export async function listPublicTeams(
  limit = 15
): Promise<PublicTeamSummary[]> {
  const entries = await redis.zRange(PUBLIC_TEAMS_KEY, 0, -1);
  const candidateIds = [...entries]
    .sort((a, b) => Number(b.score ?? 0) - Number(a.score ?? 0))
    .map((e) => e.member)
    .slice(0, limit * 2);

  const results: PublicTeamSummary[] = [];
  for (const teamId of candidateIds) {
    if (results.length >= limit) break;
    const [meta, memberCount] = await Promise.all([
      redis.hGetAll(teamMetaKey(teamId)),
      redis.zCard(teamMembersKey(teamId)),
    ]);
    const isPublic = Boolean(meta?.name) && meta.isPublic !== '0';
    if (!isPublic || memberCount <= 0 || memberCount >= MAX_TEAM_MEMBERS) {
      await redis.zRem(PUBLIC_TEAMS_KEY, [teamId]);
      continue;
    }
    results.push({
      teamId,
      name: meta.name || `Crew ${teamId}`,
      createdBy: meta.createdBy || 'runner',
      isPublic: true,
      memberCount,
      maxMembers: MAX_TEAM_MEMBERS,
    });
  }

  return results;
}

export async function kickTeamMember(
  actorUsername: string,
  targetUsername: string,
  now = new Date()
): Promise<TeamResponse> {
  const dateStr = getUtcDateString(now);
  const cleanActor = normalizeRunnerId(actorUsername);
  const cleanTarget = normalizeRunnerId(targetUsername);

  if (!cleanActor) {
    throw new Error('Missing runner identity.');
  }
  if (!cleanTarget) {
    throw new Error('Choose a teammate to kick.');
  }
  if (cleanActor === cleanTarget) {
    throw new Error('Use Leave instead of kicking yourself.');
  }

  const teamId = await redis.get(userTeamKey(cleanActor));
  if (!teamId) {
    throw new Error('You are not in a team.');
  }

  const meta = await redis.hGetAll(teamMetaKey(teamId));
  if (!meta || !meta.name) {
    throw new Error('Team not found.');
  }
  if (meta.createdBy && meta.createdBy !== cleanActor) {
    throw new Error(`Only crew lead u/${meta.createdBy} can kick members.`);
  }

  const targetTeamId = await redis.get(userTeamKey(cleanTarget));
  if (targetTeamId !== teamId) {
    throw new Error(`u/${cleanTarget} is not in your crew.`);
  }

  const activeLock = await getActiveTeamLeg(dateStr, teamId, now.getTime());
  if (activeLock?.username === cleanTarget) {
    await redis.del(teamActiveLegKey(dateStr, teamId));
  }

  await redis.zRem(teamMembersKey(teamId), [cleanTarget]);
  await redis.del(userTeamKey(cleanTarget));
  await resetUserLegProgressOnLeave(cleanTarget, now, teamId);

  const memberEntries = await redis.zRange(teamMembersKey(teamId), 0, -1);
  const remainingNames = memberEntries.map((e) => e.member);
  const storedOrder = await getStoredTeamOrder(teamId);
  const nextOrder = resolveOrderedUsernames(remainingNames, storedOrder);
  await redis.set(teamOrderKey(teamId), JSON.stringify(nextOrder));

  const isPublic = meta.isPublic !== '0';
  await syncPublicTeamIndex(teamId, isPublic, remainingNames.length);

  const team = await getTeamForUser(cleanActor, now);
  return {
    team,
    message: `Removed u/${cleanTarget} from "${team?.name ?? meta.name}".`,
  };
}

export async function leaveTeamForUser(
  rawUsername: string,
  now = new Date()
): Promise<TeamResponse> {
  const username = normalizeRunnerId(rawUsername);
  const dateStr = getUtcDateString(now);
  const teamId = await redis.get(userTeamKey(username));
  if (!teamId) {
    await resetUserLegProgressOnLeave(username, now, null);
    return {
      team: null,
      message: 'You are not in a team. Leg progress reset.',
    };
  }

  await releaseTeamLegLock(username, now);
  await redis.zRem(teamMembersKey(teamId), [username]);
  await redis.del(userTeamKey(username));
  await resetUserLegProgressOnLeave(username, now, teamId);

  const remaining = await redis.zCard(teamMembersKey(teamId));
  if (remaining === 0) {
    await redis.del(teamMetaKey(teamId));
    await redis.del(teamMembersKey(teamId));
    await redis.del(teamOrderKey(teamId));
    await redis.del(teamFrontierKey(dateStr, teamId));
    await redis.del(teamActiveLegKey(dateStr, teamId));
    await redis.del(teamLegCompletionsKey(dateStr, teamId));
    await redis.del(teamFrontierWindowKey(dateStr, teamId));
    await redis.zRem(PUBLIC_TEAMS_KEY, [teamId]);
  } else {
    const meta = await redis.hGetAll(teamMetaKey(teamId));
    const isPublic = meta.isPublic !== '0';

    if (meta.createdBy === username) {
      const remainingEntries = await redis.zRange(teamMembersKey(teamId), 0, -1);
      const remainingNames = remainingEntries.map((e) => e.member);
      const storedOrder = await getStoredTeamOrder(teamId);
      const nextOrder = resolveOrderedUsernames(remainingNames, storedOrder);
      const leadRunner = nextOrder[0];

      if (leadRunner) {
        await redis.hSet(teamMetaKey(teamId), { createdBy: leadRunner });
      }
    }

    await syncPublicTeamIndex(teamId, isPublic, remaining);
  }

  return {
    team: null,
    message: 'Left your team and reset leg progress.',
  };
}