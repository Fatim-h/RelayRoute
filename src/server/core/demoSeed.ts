import { redis } from '@devvit/web/server';
import { getUtcDateString } from './routeEngine';
import { MAX_TEAM_MEMBERS } from './teams';

const DEMO_PREFIX = 'demo_runner_';
const PUBLIC_TEAMS_KEY = 'teams:public';

const DEMO_CREWS = [
  {
    teamId: 't-demo-alpha',
    name: 'Midnight Express',
    createdBy: `${DEMO_PREFIX}lead`,
    isPublic: true,
    members: [
      { username: `${DEMO_PREFIX}lead`, pts: 420, ranToday: true },
      { username: `${DEMO_PREFIX}scout`, pts: 310, ranToday: true },
      { username: `${DEMO_PREFIX}signal`, pts: 265, ranToday: false },
    ],
  },
  {
    teamId: 't-demo-beta',
    name: 'Late Night Pacers',
    createdBy: `${DEMO_PREFIX}relay`,
    isPublic: true,
    members: [
      { username: `${DEMO_PREFIX}relay`, pts: 380, ranToday: true },
      { username: `${DEMO_PREFIX}anchor`, pts: 295, ranToday: false },
    ],
  },
];

export async function seedDemoDataForTesting(
  currentUsername: string,
  now = new Date()
): Promise<{ ok: boolean; message: string }> {
  const dateStr = getUtcDateString(now);
  const nowMs = now.getTime();

  for (let cIdx = 0; cIdx < DEMO_CREWS.length; cIdx++) {
    const crew = DEMO_CREWS[cIdx]!;
    const tKey = `team:${crew.teamId}`;
    const mKey = `team:${crew.teamId}:members`;

    await redis.del(mKey);
    await redis.hSet(tKey, {
      id: crew.teamId,
      name: crew.name,
      createdBy: crew.createdBy,
      createdAt: String(nowMs - (cIdx + 1) * 600_000),
      isPublic: crew.isPublic ? '1' : '0',
    });

    for (let mIdx = 0; mIdx < crew.members.length; mIdx++) {
      const m = crew.members[mIdx]!;
      const joinedAt = nowMs - (crew.members.length - mIdx) * 120_000;

      await redis.zAdd(mKey, { member: m.username, score: joinedAt });
      await redis.hSet(`user:${m.username}`, {
        lifetime: String(m.pts),
        streak: String(2 + mIdx),
      });

      if (m.ranToday) {
        await redis.zAdd(`route:${dateStr}:players`, {
          member: m.username,
          score: nowMs - 60_000,
        });
      }

      const dayPts = m.ranToday ? Math.max(50, Math.round(m.pts * 0.35)) : 25;
      await redis.zAdd(`lb:day:${dateStr}`, {
        member: m.username,
        score: dayPts,
      });
      await redis.zAdd('lb:all', {
        member: m.username,
        score: m.pts,
      });
    }

    if (crew.isPublic && crew.members.length < MAX_TEAM_MEMBERS) {
      await redis.zAdd(PUBLIC_TEAMS_KEY, {
        member: crew.teamId,
        score: nowMs - cIdx * 1000,
      });
    }
  }

  return {
    ok: true,
    message: `Seeded ${DEMO_CREWS.length} open public crews and sample leaderboard runners for u/${currentUsername} (${dateStr}).`,
  };
}