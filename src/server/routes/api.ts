import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
  RouteTodayResponse,
} from '../../shared/api';
import { guessMetaAnswer } from '../core/metaAndBoards';
import {
  buildRouteTodayResponse,
  resetTodayScoringForTesting,
  startLegForUser,
  submitLegForUser,
} from '../core/redisStore';
import { getUtcDateString } from '../core/routeEngine';
import {
  claimTeamLegLock,
  createTeamForUser,
  getTeamForUser,
  joinTeamForUser,
  leaveTeamForUser,
  listPublicTeams,
  recordTeamLegCompletion,
  releaseTeamLegLock,
  setTeamOrder,
  setTeamVisibility,
} from '../core/teams';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

api.get('/route/today', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const payload = await buildRouteTodayResponse(username);
    return c.json<RouteTodayResponse>(payload);
  } catch (error) {
    console.error(`GET /api/route/today error on post ${postId}:`, error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to load today’s route',
      },
      500
    );
  }
});

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? `Initialization failed: ${error.message}`
            : 'Unknown error during initialization',
      },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});

api.post('/leg/start', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  try {
    const body = (await c.req.json()) as { nodeIndex?: number };
    const nodeIndex = Number(body.nodeIndex ?? 1);
    await claimTeamLegLock(username, nodeIndex);
    const data = await startLegForUser(username, nodeIndex);
    return c.json(data);
  } catch (error) {
    await releaseTeamLegLock(username).catch(() => {});
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to start leg',
      },
      400
    );
  }
});

api.post('/leg/cancel', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    await releaseTeamLegLock(username);
    return c.json({ ok: true });
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to release lock',
      },
      400
    );
  }
});

api.post('/leg/submit', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
  try {
    const body = (await c.req.json()) as {
      nodeIndex: number;
      sequenceAnswer?: number[];
      pathAnswer?: [number, number][];
    };
    const data = await submitLegForUser(username, body);
    const isSolved = Boolean(data.solved ?? data.correct ?? data.nodeLit);
    if (isSolved) {
      await recordTeamLegCompletion(username, Number(body.nodeIndex ?? 1));
    } else {
      await releaseTeamLegLock(username);
    }
    return c.json(data);
  } catch (error) {
    await releaseTeamLegLock(username).catch(() => {});
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to submit leg',
      },
      400
    );
  }
});

api.post('/meta/guess', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const body = (await c.req.json()) as { guess?: string };
    const rawGuess = typeof body.guess === 'string' ? body.guess : '';
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const data = await guessMetaAnswer(username, rawGuess);
    return c.json(data);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to submit guess',
      },
      400
    );
  }
});

api.get('/team', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const team = await getTeamForUser(username);
    return c.json({ team });
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to load team',
      },
      400
    );
  }
});

api.get('/teams/public', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const teams = await listPublicTeams(15);
    return c.json({ teams });
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to load public teams',
      },
      400
    );
  }
});

api.post('/team/create', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      name?: string;
      isPublic?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name : '';
    const isPublic = typeof body?.isPublic === 'boolean' ? body.isPublic : true;
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await createTeamForUser(username, name, isPublic);
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to create team',
      },
      400
    );
  }
});

api.post('/team/visibility', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      isPublic?: boolean;
    };
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await setTeamVisibility(username, Boolean(body?.isPublic));
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to update team visibility',
      },
      400
    );
  }
});

api.post('/team/join', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const body = (await c.req.json().catch(() => ({}))) as { teamId?: string };
    const teamId = typeof body?.teamId === 'string' ? body.teamId : '';
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await joinTeamForUser(username, teamId);
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to join team',
      },
      400
    );
  }
});

api.post('/team/leave', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await leaveTeamForUser(username);
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to leave team',
      },
      400
    );
  }
});

api.get('/leaderboard', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const scope = c.req.query('scope') === 'all' ? 'all' : 'day';
    const dateStr = getUtcDateString(new Date());
    const key = scope === 'all' ? 'lb:all' : `lb:day:${dateStr}`;
    const rawEntries = await redis.zRange(key, 0, 19);
    const entries = [...rawEntries]
      .sort((a, b) => Number(b.score ?? 0) - Number(a.score ?? 0))
      .map((entry) => ({
        username: entry.member,
        points: Number(entry.score ?? 0),
      }));
    return c.json({ scope, date: dateStr, entries });
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to load leaderboard',
      },
      400
    );
  }
});

api.post('/dev/reset-today', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await resetTodayScoringForTesting(username);
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to reset today’s route',
      },
      400
    );
  }
});

import {seedDemoDataForTesting} from '../core/demoSeed';
api.post('/dev/seed-demo', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await seedDemoDataForTesting(username);
    return c.json(result);
  } catch (error) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to seed demo data',
      },
      400
    );
  }
});

api.post('/team/order', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required' },
      400
    );
  }
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      order?: string[];
    };
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const result = await setTeamOrder(
      username,
      Array.isArray(body?.order) ? body.order : []
    );
    return c.json({ status: 'ok', ...result });
  } catch (err) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Could not save relay order.',
      },
      400
    );
  }
});