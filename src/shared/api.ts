export type ThemeId =
  | 'midnight_subway'
  | 'lost_library'
  | 'space_freight'
  | 'island_expedition'
  | 'museum_heist';

export type MiniGameId =
  | 'sequence_lock'
  | 'signal_path'
  | 'cipher_plate'
  | 'pulse_sync'
  | 'code_relay';
export type MiniGameType = MiniGameId;

export type RouteStatus = 'active' | 'lit' | 'cracked' | 'stalled' | 'closed';

export type AitaVerdictOption = 'You are the A' | 'You are not the A';

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export interface RunnerBadgeView {
  userId: string;
}

export interface NodeView {
  index: number;
  name: string;
  miniGame: MiniGameId;
  solves: number;
  required: number;
  lit: boolean;
  fragment?: string;
  runners: RunnerBadgeView[];
  extraRunnerCount: number;
}

export interface TeamMemberView {
  username: string;
  lifetimePoints: number;
  ranLegToday: boolean;
}

export interface MeRouteState {
  username: string;
  rank: string;
  lifetimePoints: number;
  streak: number;
  ranAnyLegToday: boolean;
  ranFrontierNode: boolean;
  solvedMetaToday: boolean;
  metaGuessesRemaining: number;
  cooldownUntilMs: number | null;
  cooldownSecondsRemaining: number;
}

export interface AitaMetaChallenge {
  title: string;
  subredditLabel: string;
  revealedParts: string[];
  totalParts: number;
  options: AitaVerdictOption[];
}

export interface TeamMember {
  username: string;
  joinedAt: number;
  ranLegToday: boolean;
  lifetimePoints: number;
  avatarUrl?: string;
}

export interface ActiveTeamLegLock {
  username: string;
  nodeIndex: number;
  startedAt: number;
}

export interface TeamInfo {
  teamId: string;
  name: string;
  createdBy: string;
  isPublic?: boolean;
  customOrder?: string[];
  members: TeamMember[];
  legsCompletedToday: number;
  activeLeg?: ActiveTeamLegLock | null;
  assignedRunnerForFrontier?: string | null;
}

export type TeamView = TeamInfo;

export interface TeamResponse {
  team: TeamInfo | null;
  message: string;
}

export interface PublicTeamSummary {
  teamId: string;
  name: string;
  createdBy: string;
  isPublic: boolean;
  memberCount: number;
  maxMembers: number;
}

export interface PublicTeamsResponse {
  teams: PublicTeamSummary[];
}

export interface RouteTodayResponse {
  status: RouteStatus | 'error';
  message?: string;
  routeNumber: number;
  theme: ThemeId;
  themeLabel: string;
  layoutId: number;
  totalStations: number;
  frontier: number;
  litCount: number;
  secondsUntilReset: number;
  tailwindActive?: boolean;
  metaUnlocked: boolean;
  metaSolvedByCount?: number;
  lateHintRevealed?: boolean;
  lateHintText?: string;
  pathbreakerUsername?: string | null;
  aitaChallenge: AitaMetaChallenge;
  nodes: NodeView[];
  team: TeamInfo | null;
  me: MeRouteState;
}

export interface SequenceLockChallenge {
  kind: 'sequence_lock';
  gridSize: number;
  sequenceLength: number;
  sequence?: number[];
  maxAttempts?: number;
}

export interface SignalPathChallenge {
  kind: 'signal_path';
  rows: number;
  cols: number;
  start: [number, number];
  end: [number, number];
  requiredStops: [number, number][];
  blocked: [number, number][];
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
  codeLength: number;
  maxAttempts: number;
  targetSum?: number;
}

export type ClientMiniGameChallenge =
  | SequenceLockChallenge
  | SignalPathChallenge
  | PulseSyncChallenge
  | CodeRelayChallenge;

export type MiniGameChallenge = ClientMiniGameChallenge;

export interface LegStartResponse {
  status?: 'ok' | 'error';
  message?: string;
  legToken: string;
  nodeIndex: number;
  nodeName: string;
  miniGame: MiniGameId;
  seed: number;
  difficulty: number;
  simpler?: boolean;
  wrongCount?: number;
  startedAt?: number;
  challenge: ClientMiniGameChallenge;
}

export interface LegSubmitResponse {
  status?: 'ok' | 'error';
  solved?: boolean;
  correct?: boolean;
  message: string;
  nodeLit: boolean;
  pointsAwarded: number;
  fragmentRevealed?: string;
  whisper?: string;
  cooldownUntilMs?: number;
  newChallenge?: ClientMiniGameChallenge;
}

export interface LeaderboardEntryView {
  username: string;
  points: number;
  rank?: number;
  rankPosition?: number;
  rankTitle?: string;
  streak?: number;
}

export interface LeaderboardResponse {
  scope?: 'day' | 'all';
  date?: string;
  entries: LeaderboardEntryView[];
  today?: LeaderboardEntryView[];
  allTime?: LeaderboardEntryView[];
}

export interface MetaGuessResponse {
  status?: 'ok' | 'error';
  correct?: boolean;
  message: string;
  pointsAwarded?: number;
  metaSolvedByCount?: number;
  metaGuessesRemaining?: number;
  solvedMetaToday?: boolean;
}

export interface InitResponse {
  type: 'init';
  postId: string;
  count: number;
  username: string;
}

export interface IncrementResponse {
  type: 'increment';
  postId: string;
  count: number;
}

export interface DecrementResponse {
  type: 'decrement';
  postId: string;
  count: number;
}