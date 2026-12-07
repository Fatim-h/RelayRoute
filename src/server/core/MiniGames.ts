import type {
  MiniGameChallenge,
  MiniGameType,
  SequenceLockChallenge,
  SignalPathChallenge,
} from '../../shared/api';
import { hashString } from '../../shared/api';

export interface ServerSequenceLockChallenge extends SequenceLockChallenge {
  sequence: number[];
}

export interface PulseSyncChallenge {
  kind: 'pulse_sync';
  targetHits: number;
  maxAttempts: number;
  windowStart: number;
  windowEnd: number;
}

export interface CodeRelayChallenge {
  kind: 'code_relay';
  digits: number[];
  maxAttempts: number;
}

export type ServerMiniGameChallenge =
  | ServerSequenceLockChallenge
  | SignalPathChallenge
  | PulseSyncChallenge
  | CodeRelayChallenge;

export interface PlayerSkillProfile {
  rank?: string;
  points?: number;
}

export interface LegSubmissionPayload {
  sequenceAnswer?: number[];
  pathAnswer?: [number, number][];
  pulseHits?: number[];
  codeAnswer?: number[];
}

function getRankBonus(rank?: string): number {
  const normalized = (rank ?? '').trim().toLowerCase();
  if (!normalized) return 0;
  if (
    normalized.includes('legend') ||
    normalized.includes('grand') ||
    normalized.includes('master')
  ) {
    return 2;
  }
  if (
    normalized.includes('senior') ||
    normalized.includes('express') ||
    normalized.includes('veteran')
  ) {
    return 1.5;
  }
  if (
    normalized.includes('conductor') ||
    normalized.includes('dispatch') ||
    normalized.includes('pro')
  ) {
    return 1;
  }
  if (
    normalized.includes('runner') ||
    normalized.includes('scout') ||
    normalized.includes('cadet')
  ) {
    return 0.5;
  }
  return 0;
}

export function computeMiniGameComplexity(profile?: PlayerSkillProfile): number {
  const points = Math.max(0, Number(profile?.points ?? 0));
  const rankBonus = getRankBonus(profile?.rank);
  const pointsBonus = Math.min(2.5, Math.floor(points / 500) * 0.5);
  return Math.max(0, Math.min(4, Math.floor(rankBonus + pointsBonus)));
}

function createSeededRng(seedKey: string): () => number {
  let state = hashString(seedKey) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getHumanFloorSeconds(miniGame: MiniGameType): number {
  if (miniGame === 'signal_path') return 8;
  return 3;
}

export function generateServerChallenge(
  routeId: string,
  nodeIndex: number,
  userId: string,
  miniGame: MiniGameType,
  simpler: boolean,
  skill?: PlayerSkillProfile
): ServerMiniGameChallenge {
  const complexityTier = simpler ? 0 : computeMiniGameComplexity(skill);
  const rng = createSeededRng(
    `challenge:${routeId}:${nodeIndex}:${userId}:${miniGame}:${simpler ? 'simple' : `t${complexityTier}`}`
  );

  const gameKind = String(miniGame);

  if (gameKind === 'pulse_sync') {
    const targetHits = simpler
      ? 2
      : Math.min(4, 2 + Math.floor(complexityTier / 2));
    const windowWidth = simpler
      ? 0.36
      : Math.max(0.18, 0.3 - complexityTier * 0.03);
    const windowStart = Number(
      (0.2 + rng() * Math.max(0.1, 0.55 - windowWidth)).toFixed(2)
    );
    const windowEnd = Number(
      Math.min(0.95, windowStart + windowWidth).toFixed(2)
    );
    return {
      kind: 'pulse_sync',
      targetHits,
      maxAttempts: simpler ? 3 : 2,
      windowStart,
      windowEnd,
    };
  }

  if (gameKind === 'code_relay') {
    const length = simpler ? 3 : Math.min(5, 4 + (complexityTier >= 3 ? 1 : 0));
    const digits: number[] = [];
    for (let i = 0; i < length; i++) {
      digits.push(Math.floor(rng() * 9) + 1);
    }
    return {
      kind: 'code_relay',
      digits,
      maxAttempts: simpler ? 3 : 2,
    };
  }

  if (gameKind === 'sequence_lock' || gameKind === 'cipher_plate') {
    const gridSize = simpler ? 6 : complexityTier >= 3 ? 16 : 9;
    const sequenceLength = simpler
      ? Math.max(3, 3 + Math.floor(nodeIndex / 3))
      : Math.min(8, 3 + complexityTier + Math.floor(nodeIndex / 2));
    const maxAttempts = simpler ? 3 : complexityTier >= 3 ? 2 : 3;

    const sequence: number[] = [];
    for (let i = 0; i < sequenceLength; i++) {
      sequence.push(Math.floor(rng() * gridSize));
    }
    return {
      kind: 'sequence_lock',
      gridSize,
      sequenceLength,
      maxAttempts,
      sequence,
    };
  }

  const size = simpler
    ? 4
    : complexityTier >= 4
      ? 6
      : complexityTier >= 2
        ? 5
        : 4;
  const start: [number, number] = [0, 0];
  const end: [number, number] = [size - 1, size - 1];

  const visited = new Set<string>(['0,0']);
  const solutionPath: [number, number][] = [[0, 0]];
  let currR = 0;
  let currC = 0;
  let safety = 0;

  while ((currR !== end[0] || currC !== end[1]) && safety < 120) {
    safety++;
    const dirs: [number, number][] = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ];
    const candidates = dirs
      .map(([dr, dc]) => [currR + dr, currC + dc] as [number, number])
      .filter(
        ([nr, nc]) =>
          nr >= 0 &&
          nr < size &&
          nc >= 0 &&
          nc < size &&
          !visited.has(`${nr},${nc}`)
      );

    if (candidates.length === 0) break;

    candidates.sort((a, b) => {
      const distA =
        end[0] - a[0] + (end[1] - a[1]) + (rng() - 0.5) * 1.6;
      const distB =
        end[0] - b[0] + (end[1] - b[1]) + (rng() - 0.5) * 1.6;
      return distA - distB;
    });

    const next = candidates[0]!;
    currR = next[0];
    currC = next[1];
    visited.add(`${currR},${currC}`);
    solutionPath.push([currR, currC]);
  }

  const reachedEnd =
    solutionPath[solutionPath.length - 1]![0] === end[0] &&
    solutionPath[solutionPath.length - 1]![1] === end[1];

  if (!reachedEnd) {
    const fallback: [number, number][] = [[0, 0]];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === 0 && c === 0) continue;
        fallback.push([r, r % 2 === 0 ? c : size - 1 - c]);
      }
    }
    const reqCount = simpler
      ? 1
      : Math.min(4, 1 + complexityTier + Math.floor(nodeIndex / 3));
    const requiredStops = fallback.slice(1, 1 + reqCount);
    const onFallback = new Set<string>(fallback.map(([r, c]) => `${r},${c}`));
    const blocked: [number, number][] = [];
    const maxBlocked = simpler
      ? 1
      : Math.min(6, 2 + complexityTier + Math.floor(nodeIndex / 2));
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!onFallback.has(`${r},${c}`) && blocked.length < maxBlocked) {
          blocked.push([r, c]);
        }
      }
    }
    return {
      kind: 'signal_path',
      rows: size,
      cols: size,
      start,
      end,
      requiredStops,
      blocked,
    };
  }

  const interior = solutionPath.slice(1, -1);
  const stopCount = simpler
    ? 1
    : Math.min(
        4,
        Math.max(1, Math.min(interior.length, 1 + Math.floor(complexityTier / 2)))
      );
  const requiredStops: [number, number][] = [];
  if (interior.length > 0 && stopCount > 0) {
    const step = Math.max(1, Math.floor(interior.length / stopCount));
    for (
      let i = 0;
      i < interior.length && requiredStops.length < stopCount;
      i += step
    ) {
      requiredStops.push(interior[i]!);
    }
  }

  const onSolution = new Set<string>(solutionPath.map(([r, c]) => `${r},${c}`));
  const blocked: [number, number][] = [];
  const maxBlocked = simpler
    ? 1
    : Math.min(7, 2 + complexityTier + Math.floor(nodeIndex / 2));
  const blockChance = simpler
    ? 0.25
    : Math.min(0.75, 0.4 + complexityTier * 0.08);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const key = `${r},${c}`;
      if (
        !onSolution.has(key) &&
        blocked.length < maxBlocked &&
        rng() < blockChance
      ) {
        blocked.push([r, c]);
      }
    }
  }

  return {
    kind: 'signal_path',
    rows: size,
    cols: size,
    start,
    end,
    requiredStops,
    blocked,
  };
}

export function sanitizeChallengeForClient(
  challenge: ServerMiniGameChallenge
): MiniGameChallenge {
  if (challenge.kind === 'sequence_lock') {
    return {
      kind: 'sequence_lock',
      gridSize: challenge.gridSize,
      sequenceLength: challenge.sequenceLength,
      maxAttempts: challenge.maxAttempts ?? 3,
      sequence: challenge.sequence,
    };
  }
  if (challenge.kind === 'pulse_sync') {
    return challenge as unknown as MiniGameChallenge;
  }
  if (challenge.kind === 'code_relay') {
    return {
      kind: 'code_relay',
      codeLength: challenge.digits.length,
      maxAttempts: challenge.maxAttempts,
      targetSum: challenge.digits.reduce((a, b) => a + b, 0),
    } as unknown as MiniGameChallenge;
  }
  return challenge;
}

export function validateLegSubmission(
  challenge: ServerMiniGameChallenge,
  payload: LegSubmissionPayload
): boolean {
  if (challenge.kind === 'sequence_lock') {
    const ans = payload.sequenceAnswer;
    if (!Array.isArray(ans) || ans.length !== challenge.sequence.length) {
      return false;
    }
    return challenge.sequence.every((val, idx) => ans[idx] === val);
  }

  if (challenge.kind === 'pulse_sync') {
    const hits = payload.pulseHits;
    if (!Array.isArray(hits) || hits.length < challenge.targetHits) {
      return false;
    }
    const pad = 0.03;
    const minAllowed = Math.max(0, challenge.windowStart - pad);
    const maxAllowed = Math.min(1, challenge.windowEnd + pad);
    const validHits = hits.filter(
      (val) =>
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val >= minAllowed &&
        val <= maxAllowed
    );
    return validHits.length >= challenge.targetHits;
  }

 if (challenge.kind === 'code_relay') {
  const ans = payload.codeAnswer;
  const expectedSum = challenge.digits.reduce((acc, d) => acc + d, 0);
  if (!Array.isArray(ans) || ans.length !== challenge.digits.length) {
    return false;
  }
  const allValidDigits = ans.every(
    (d) => typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 9
  );
  if (!allValidDigits) return false;
  const actualSum = ans.reduce((acc, d) => acc + d, 0);
  return actualSum === expectedSum;
}

  const path = payload.pathAnswer;
  if (!Array.isArray(path) || path.length < 2) return false;

  const blockedSet = new Set(challenge.blocked.map(([r, c]) => `${r},${c}`));
  const visited = new Set<string>();

  for (let i = 0; i < path.length; i++) {
    const cell = path[i];
    if (!Array.isArray(cell) || cell.length !== 2) return false;
    const [r, c] = cell;
    if (
      typeof r !== 'number' ||
      typeof c !== 'number' ||
      r < 0 ||
      r >= challenge.rows ||
      c < 0 ||
      c >= challenge.cols
    ) {
      return false;
    }
    const key = `${r},${c}`;
    if (blockedSet.has(key) || visited.has(key)) return false;
    visited.add(key);

    if (i > 0) {
      const [pr, pc] = path[i - 1]!;
      if (Math.abs(r - pr) + Math.abs(c - pc) !== 1) return false;
    }
  }

  const first = path[0]!;
  const last = path[path.length - 1]!;
  if (first[0] !== challenge.start[0] || first[1] !== challenge.start[1]) {
    return false;
  }
  if (last[0] !== challenge.end[0] || last[1] !== challenge.end[1]) {
    return false;
  }

  for (const [rr, rc] of challenge.requiredStops) {
    if (!visited.has(`${rr},${rc}`)) return false;
  }

  return true;
}