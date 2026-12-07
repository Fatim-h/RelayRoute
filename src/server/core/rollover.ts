import { reddit, redis } from '@devvit/web/server';
import { getMetaForDate } from './metaAndBoards';
import { ensureRouteInitialized, TOTAL_STATIONS } from './redisStore';
import { getUtcDateString } from './routeEngine';

export async function runDailyRollover(targetDate = new Date()) {
  const dateStr = getUtcDateString(targetDate);
  const yesterdayStr = getUtcDateString(
    new Date(targetDate.getTime() - 86_400_000)
  );

  const rKey = `route:${dateStr}`;
  const existingPostId = await redis.hGet(rKey, 'createdPostId');
  if (existingPostId) {
    return { skipped: true, date: dateStr, postId: existingPostId };
  }

  const yKey = `route:${yesterdayStr}`;
  const yStatus = await redis.hGet(yKey, 'status');
  const yLitCount = Number((await redis.hGet(yKey, 'litCount')) || '0');
  if (yStatus === 'active') {
    await redis.hSet(yKey, {
      status: yLitCount >= TOTAL_STATIONS ? 'lit' : 'stalled',
    });
  }

  const yesterdayPlayerCount = Number(
    await redis.zCard(`route:${yesterdayStr}:players`)
  );
  const plan = await ensureRouteInitialized(dateStr, yesterdayPlayerCount);

  const post = await reddit.submitCustomPost({
    title: `Relay Route #${plan.routeNumber}: ${plan.themeLabel}`,
  });

  await redis.hSet(rKey, {
    createdPostId: post.id,
  });

  try {
    const requiredPerNode = (await redis.hGet(rKey, 'N')) || '1';
    const comment = await reddit.submitComment({
      id: post.id,
      text: `[Dispatch — ${plan.themeLabel}] Line #${plan.routeNumber} is open (${dateStr} UTC). Station 1 (${plan.stations[0]}) needs ${requiredPerNode} leg(s) to light!`,
    });
    await comment.distinguish();
  } catch {
    // Safe fallback if comment permissions aren't granted yet
  }

  const meta = await getMetaForDate(dateStr);
  return {
    skipped: false,
    date: dateStr,
    postId: post.id,
    theme: plan.themeLabel,
    metaId: meta.sourcePostId ?? `meta-${dateStr}`,
  };
}