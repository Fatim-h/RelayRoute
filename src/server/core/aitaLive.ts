import { redis, reddit } from '@devvit/web/server';
import type { AitaVerdictOption } from '../../shared/api';

export interface DailyAitaCase {
  title: string;
  subredditLabel: string;
  fragments: string[];
  answer: AitaVerdictOption;
  lateHint: string;
  whispers?: string[];
  sourcePostId?: string;
}

const AITA_CACHE_TTL_SECONDS = 60 * 60 * 48;

function aitaCacheKey(dateStr: string): string {
  return `meta:${dateStr}:aita`;
}

function aitaFetchLockKey(dateStr: string): string {
  return `meta:${dateStr}:aita:fetch_lock`;
}

function sanitizeAitaBody(rawBody: string): string {
  const withoutEdits =
    rawBody.split(/\n+\s*(?:edit|update)\s*[:\-–—]/i)[0] ?? rawBody;

  return withoutEdits
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~`>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapFlairToVerdict(flairText?: string | null): AitaVerdictOption | null {
  const normalized = (flairText ?? '').trim().toLowerCase();
  if (!normalized) return null;

  if (
    normalized.includes('not the a') ||
    normalized === 'nta' ||
    normalized.startsWith('nta ')
  ) {
    return 'You are not the A';
  }

  if (
    normalized === 'asshole' ||
    normalized === 'yta' ||
    normalized.startsWith('yta ') ||
    normalized.includes('you are the a')
  ) {
    return 'You are the A';
  }

  return null;
}

function splitIntoBalancedParts(
  cleanText: string,
  partCount = 5
): string[] | null {
  const sentences =
    cleanText
      .match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g)
      ?.map((s) => s.trim())
      .filter((s) => s.length >= 12) ?? [];

  if (sentences.length < partCount) {
    return null;
  }

  const totalChars = sentences.reduce((sum, s) => sum + s.length, 0);
  const targetChunkSize = totalChars / partCount;

  const chunks: string[] = [];
  let currentSentences: string[] = [];
  let currentChars = 0;

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i]!;
    const remainingSentences = sentences.length - i;
    const remainingBuckets = partCount - chunks.length;

    currentSentences.push(sentence);
    currentChars += sentence.length;

    const mustLeaveOnePerRemainingBucket =
      remainingSentences - 1 >= remainingBuckets - 1;

    if (
      chunks.length < partCount - 1 &&
      mustLeaveOnePerRemainingBucket &&
      (currentChars >= targetChunkSize ||
        remainingSentences - 1 === remainingBuckets - 1)
    ) {
      chunks.push(currentSentences.join(' '));
      currentSentences = [];
      currentChars = 0;
    }
  }

  if (currentSentences.length > 0) {
    chunks.push(currentSentences.join(' '));
  }

  return chunks.length === partCount ? chunks : null;
}

export async function fetchAndCacheDailyAitaCase(
  dateStr: string
): Promise<DailyAitaCase | null> {
  const cacheKey = aitaCacheKey(dateStr);
  const cachedRaw = await redis.get(cacheKey);
  if (cachedRaw) {
    try {
      return JSON.parse(cachedRaw) as DailyAitaCase;
    } catch {
      await redis.del(cacheKey);
    }
  }

  const lockAcquired = await redis.set(aitaFetchLockKey(dateStr), '1', {
    nx: true,
  });
  if (!lockAcquired) {
    return null;
  }
  await redis.expire(aitaFetchLockKey(dateStr), 60);

  try {
    const listing = await reddit
      .getTopPosts({
        subredditName: 'AmITheAsshole',
        timeframe: 'day',
        limit: 25,
      })
      .all();

    for (const post of listing) {
      const title = (post.title ?? '').trim();
      const lowerTitle = title.toLowerCase();

      if (
        !title ||
        lowerTitle.startsWith('meta') ||
        lowerTitle.startsWith('update') ||
        lowerTitle.includes('[update]')
      ) {
        continue;
      }

      const answer = mapFlairToVerdict(post.flair?.text);
      if (!answer) continue;

      const rawBody = (post.body ?? '').trim();
      if (!rawBody || rawBody === '[removed]' || rawBody === '[deleted]') {
        continue;
      }

      const cleanBody = sanitizeAitaBody(rawBody);

      if (cleanBody.length < 350 || cleanBody.length > 1600) {
        continue;
      }

      const fragments = splitIntoBalancedParts(cleanBody, 5);
      if (!fragments) continue;

      const parsedCase: DailyAitaCase = {
        title: title.slice(0, 180),
        subredditLabel: 'r/AmITheAsshole',
        fragments,
        answer,
        lateHint: `Community thread context: ${post.numberOfComments} comments weighed in on this case.`,
        whispers: [
          'Read every crew member’s perspective before casting your verdict.',
          'Check who was left carrying the extra load in the story.',
          'Look closely at whether the reaction matched the situation.',
        ],
        sourcePostId: post.id,
      };

      await redis.set(cacheKey, JSON.stringify(parsedCase));
      await redis.expire(cacheKey, AITA_CACHE_TTL_SECONDS);

      return parsedCase;
    }

    return null;
  } catch (err) {
    console.error(
      `[aitaLive] Failed to fetch daily AITA post for ${dateStr}:`,
      err
    );
    return null;
  }
}