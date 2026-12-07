import type { AitaVerdictOption, MiniGameId, ThemeId } from '../../shared/api';

export const TOTAL_STATIONS = 5;
export const STATION_POINTS = 5;
export const RELAY_COOLDOWN_MS = 5 * 60 * 1000;
export const RELAY_COOLDOWN_SECONDS = 300;

export interface RankTierInfo {
  title: string;
  minPoints: number;
  stationPointBonus: number;
  maxMetaGuesses: number;
  cooldownSeconds: number;
  complexityBonus: number;
}

export const RANK_TIERS: RankTierInfo[] = [
  {
    title: 'Grand Dispatch Legend',
    minPoints: 2500,
    stationPointBonus: 10,
    maxMetaGuesses: 8,
    cooldownSeconds: 90,
    complexityBonus: 2.0,
  },
  {
    title: 'Express Captain',
    minPoints: 1200,
    stationPointBonus: 7,
    maxMetaGuesses: 7,
    cooldownSeconds: 120,
    complexityBonus: 1.5,
  },
  {
    title: 'Line Conductor',
    minPoints: 650,
    stationPointBonus: 5,
    maxMetaGuesses: 7,
    cooldownSeconds: 150,
    complexityBonus: 1.5,
  },
  {
    title: 'Signal Chief',
    minPoints: 350,
    stationPointBonus: 4,
    maxMetaGuesses: 6,
    cooldownSeconds: 180,
    complexityBonus: 1.0,
  },
  {
    title: 'Switch Operator',
    minPoints: 175,
    stationPointBonus: 3,
    maxMetaGuesses: 6,
    cooldownSeconds: 210,
    complexityBonus: 1.0,
  },
  {
    title: 'Relay Runner',
    minPoints: 75,
    stationPointBonus: 2,
    maxMetaGuesses: 5,
    cooldownSeconds: 240,
    complexityBonus: 0.5,
  },
  {
    title: 'Platform Scout',
    minPoints: 25,
    stationPointBonus: 1,
    maxMetaGuesses: 5,
    cooldownSeconds: 270,
    complexityBonus: 0.5,
  },
  {
    title: 'Ticket Holder',
    minPoints: 0,
    stationPointBonus: 0,
    maxMetaGuesses: 5,
    cooldownSeconds: 300,
    complexityBonus: 0,
  },
];

export function getRankInfo(points: number): RankTierInfo {
  const safePoints = Math.max(0, Number(points) || 0);
  return (
    RANK_TIERS.find((tier) => safePoints >= tier.minPoints) ??
    RANK_TIERS[RANK_TIERS.length - 1]!
  );
}

export function getRankInfoByTitle(rankTitle?: string): RankTierInfo {
  if (!rankTitle) return RANK_TIERS[RANK_TIERS.length - 1]!;
  const normalized = rankTitle.trim().toLowerCase();
  const exact = RANK_TIERS.find((t) => t.title.toLowerCase() === normalized);
  if (exact) return exact;

  if (
    normalized.includes('legend') ||
    normalized.includes('grand') ||
    normalized.includes('master')
  ) {
    return RANK_TIERS[0]!;
  }
  if (
    normalized.includes('express') ||
    normalized.includes('captain') ||
    normalized.includes('senior') ||
    normalized.includes('veteran')
  ) {
    return RANK_TIERS[1]!;
  }
  if (normalized.includes('conductor')) {
    return RANK_TIERS[2]!;
  }
  if (normalized.includes('chief')) {
    return RANK_TIERS[3]!;
  }
  if (normalized.includes('operator')) {
    return RANK_TIERS[4]!;
  }
  if (normalized.includes('runner')) {
    return RANK_TIERS[5]!;
  }
  if (normalized.includes('scout') || normalized.includes('cadet')) {
    return RANK_TIERS[6]!;
  }
  return RANK_TIERS[RANK_TIERS.length - 1]!;
}

export function rankFromPoints(points: number): string {
  return getRankInfo(points).title;
}

export interface DailyRoutePlan {
  date: string;
  routeNumber: number;
  themeId: ThemeId;
  themeLabel: string;
  layoutId: number;
  totalStations: number;
  stations: string[];
  miniGames: MiniGameId[];
  fragments: [string, string, string, string, string];
  aitaTitle: string;
  aitaAnswer: AitaVerdictOption;
}

const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'midnight_subway', label: 'MIDNIGHT SUBWAY RELAY' },
  { id: 'lost_library', label: 'TWILIGHT ARCHIVE LINE' },
  { id: 'space_freight', label: 'STARLIGHT FREIGHT LINE' },
  { id: 'island_expedition', label: 'SUNSET COAST EXPRESS' },
  { id: 'museum_heist', label: 'VELVET GALLERY RUN' },
];

const STATION_NAMES: string[] = [
  'Platform Zero',
  'Signal Junction',
  'Switchyard North',
  'Tunnel Vault',
  'Terminus Gate',
];

const MINIGAME_ROTATION: MiniGameId[] = [
  'sequence_lock',
  'signal_path',
  'pulse_sync',
  'code_relay',
];

function buildDailyMiniGames(seed: number): MiniGameId[] {
  const games: MiniGameId[] = [];
  for (let i = 0; i < TOTAL_STATIONS; i++) {
    games.push(MINIGAME_ROTATION[(seed + i) % MINIGAME_ROTATION.length]!);
  }
  return games;
}

const AITA_SCENARIOS: {
  title: string;
  answer: AitaVerdictOption;
  parts: [string, string, string, string, string];
}[] = [
  {
    title:
      'AITA for taking the last open seat on a crowded rush-hour train after my shift?',
    answer: 'You are not the A',
    parts: [
      'Part 1: I just finished a 12-hour shift on my feet and got on the evening train.',
      'Part 2: Every seat was taken except one by the doors, and I sat down immediately.',
      'Part 3: Two stops later, someone asked me to stand so they could sit down too.',
      'Part 4: There were no priority-seat signs nearby, and nobody else had a mobility need.',
      'Part 5: I politely said I was exhausted from my shift; they called me rude.',
    ],
  },
  {
    title:
      'AITA for eating the last shared snack bar after covering everyone else’s watch?',
    answer: 'You are not the A',
    parts: [
      'Part 1: Our crew split a box of ration bars marked "Shared Crew Snacks" for the run.',
      'Part 2: Two crewmates logged off early, leaving me to push the frontier alone.',
      'Part 3: Late in the shift, I ate the final bar while keeping the relay moving.',
      'Part 4: The next day, a teammate complained I took the last one without asking.',
      'Part 5: I offered to replace the whole box today since I covered the extra legs.',
    ],
  },
  {
    title:
      'AITA for blasting music on a speaker in a quiet study car after being asked twice?',
    answer: 'You are the A',
    parts: [
      'Part 1: I sat in a quiet car with a portable speaker playing bass-heavy music.',
      'Part 2: Two people nearby asked me to turn it down or use headphones.',
      'Part 3: I had headphones in my bag, but wanted the room vibe anyway.',
      'Part 4: I turned it up slightly instead and told them to move to another car.',
      'Part 5: Now my friends say I crossed the line in a shared space.',
    ],
  },
];

export function getUtcDateString(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getSecondsUntilNextUtcMidnight(now = new Date()): number {
  const nextMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(1, Math.floor((nextMidnightUtc - now.getTime()) / 1000));
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function isTailwindWindow(now = new Date()): boolean {
  return now.getUTCHours() >= 18;
}

export function computeRequiredSolvesPerNode(_yesterdayPlayers = 0): number {
  return 1;
}

export function getDailyRoutePlan(dateStr = getUtcDateString()): DailyRoutePlan {
  const seed = hashString(`relay-route:${dateStr}`);
  const themeEntry = THEMES[seed % THEMES.length] ?? THEMES[0]!;
  const scenario =
    AITA_SCENARIOS[hashString(`aita:${dateStr}`) % AITA_SCENARIOS.length] ??
    AITA_SCENARIOS[0]!;

  return {
    date: dateStr,
    routeNumber: (seed % 900) + 101,
    themeId: themeEntry.id,
    themeLabel: themeEntry.label,
    layoutId: (seed % 6) + 1,
    totalStations: TOTAL_STATIONS,
    stations: STATION_NAMES.slice(0, TOTAL_STATIONS),
    miniGames: buildDailyMiniGames(seed),
    fragments: scenario.parts,
    aitaTitle: scenario.title,
    aitaAnswer: scenario.answer,
  };
}