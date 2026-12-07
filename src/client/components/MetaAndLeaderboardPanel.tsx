import { useCallback, useEffect, useState } from 'react';
import type {
  AitaVerdictOption,
  LeaderboardEntryView,
  LeaderboardResponse,
  MetaGuessResponse,
  RouteTodayResponse,
} from '../../shared/api';

interface MetaAndLeaderboardPanelProps {
  route: RouteTodayResponse;
  onMetaSolved: () => Promise<void>;
}

export function MetaAndLeaderboardPanel({
  route,
  onMetaSolved,
}: MetaAndLeaderboardPanelProps) {
  const [tab, setTab] = useState<'meta' | 'board'>('meta');
  const [boardScope, setBoardScope] = useState<'today' | 'allTime'>('today');
  const [boards, setBoards] = useState<LeaderboardResponse | null>(null);
  const [loadingBoards, setLoadingBoards] = useState(false);

  const [selectedVerdict, setSelectedVerdict] = useState<AitaVerdictOption | ''>(
    ''
  );
  const [submittingGuess, setSubmittingGuess] = useState(false);
  const [guessFeedback, setGuessFeedback] = useState<string | null>(null);

  const loadBoards = useCallback(async (scope: 'today' | 'allTime') => {
    setLoadingBoards(true);
    try {
      const apiScope = scope === 'today' ? 'day' : 'all';
      const res = await fetch(`/api/leaderboard?scope=${apiScope}`);
      if (res.ok) {
        const data = (await res.json()) as LeaderboardResponse;
        setBoards(data);
      }
    } finally {
      setLoadingBoards(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'board') {
      void loadBoards(boardScope);
    }
  }, [tab, boardScope, loadBoards]);

  async function handleGuessSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVerdict || submittingGuess) return;
    setSubmittingGuess(true);
    setGuessFeedback(null);
    try {
      const res = await fetch('/api/meta/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guess: selectedVerdict }),
      });
      const data = (await res.json()) as MetaGuessResponse & {
        status?: string;
        message?: string;
      };
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Could not submit verdict.');
      }
      setGuessFeedback(data.message);
      setSelectedVerdict('');
      await onMetaSolved();
    } catch (err) {
      setGuessFeedback(
        err instanceof Error ? err.message : 'Could not submit verdict.'
      );
    } finally {
      setSubmittingGuess(false);
    }
  }

  const totalStations = route.totalStations || 5;
  const litCount = route.nodes.filter((n) => n.lit).length;
  const entries: LeaderboardEntryView[] = boards
    ? boardScope === 'today'
      ? (boards.today ?? boards.entries ?? [])
      : (boards.allTime ?? boards.entries ?? [])
    : [];

  return (
    <section className="rounded-2xl border border-white/10 bg-slate-900 p-3 text-slate-100">
      {/* Tab Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1">
        <button
          type="button"
          onClick={() => setTab('meta')}
          className={`min-h-10 rounded-lg text-xs font-bold transition ${
            tab === 'meta'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          AITA Case ({litCount}/{totalStations} clues)
        </button>
        <button
          type="button"
          onClick={() => setTab('board')}
          className={`min-h-10 rounded-lg text-xs font-bold transition ${
            tab === 'board'
              ? 'bg-amber-400 text-slate-950'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Leaderboard
        </button>
      </div>

      {tab === 'meta' ? (
        <div className="mt-3 flex flex-col gap-2.5">
          <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {route.aitaChallenge.subredditLabel}
            </div>
            <div className="mt-0.5 text-xs font-bold text-white">
              {route.aitaChallenge.title}
            </div>
          </div>

          {route.pathbreakerUsername && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
              Pathbreaker:{' '}
              <span className="font-bold">u/{route.pathbreakerUsername}</span>{' '}
              ({route.metaSolvedByCount ?? 0} total solved)
            </div>
          )}

          {route.lateHintRevealed && route.lateHintText && (
            <div className="rounded-xl border border-cyan-400/40 bg-cyan-950/50 px-3 py-2 text-xs text-cyan-200">
              Late Hint: {route.lateHintText}
            </div>
          )}

          {/* Fragment List */}
          <div className="grid grid-cols-1 gap-1.5 text-xs">
            {route.nodes.map((n) => (
              <div
                key={n.index}
                className="flex items-center justify-between rounded-xl bg-slate-800/80 px-2.5 py-1.5"
              >
                <span className="truncate text-slate-200">
                  {n.lit && n.fragment
                    ? n.fragment
                    : `Station ${n.index} (${n.name}) — locked clue`}
                </span>
                <span
                  className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    n.lit
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700 text-slate-400'
                  }`}
                >
                  {n.lit ? 'OPEN' : 'LOCKED'}
                </span>
              </div>
            ))}
          </div>

          {/* Verdict Form or Status */}
          {!route.metaUnlocked ? (
            <p className="rounded-xl bg-slate-800/60 px-3 py-2 text-xs text-slate-300">
              Light all {totalStations} stations ({route.litCount}/
              {totalStations} lit) to unlock the final verdict.
            </p>
          ) : !route.me.ranAnyLegToday ? (
            <p className="rounded-xl bg-slate-800/60 px-3 py-2 text-xs text-amber-200">
              Run at least one leg today to unlock verdict guessing.
            </p>
          ) : route.me.solvedMetaToday ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
              You called today’s verdict! Discuss theories in the thread.
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleGuessSubmit(e)}
              className="flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Final Verdict</span>
                <span>{route.me.metaGuessesRemaining} / 5 guesses left</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                <div className="grid grid-cols-2 gap-1.5">
                  {route.aitaChallenge.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={
                        submittingGuess || route.me.metaGuessesRemaining <= 0
                      }
                      onClick={() => setSelectedVerdict(opt)}
                      className={`min-h-11 rounded-xl border px-2.5 text-xs font-bold transition ${
                        selectedVerdict === opt
                          ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                          : 'border-white/15 bg-slate-950 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={
                    submittingGuess ||
                    !selectedVerdict ||
                    route.me.metaGuessesRemaining <= 0
                  }
                  className="min-h-11 shrink-0 rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                >
                  {submittingGuess ? '...' : 'Submit'}
                </button>
              </div>
            </form>
          )}

          {guessFeedback && (
            <p className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-amber-200">
              {guessFeedback}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBoardScope('today')}
                className={`min-h-8.5 rounded-lg px-2.5 text-xs font-bold ${
                  boardScope === 'today'
                    ? 'bg-slate-700 text-amber-300'
                    : 'bg-slate-800/60 text-slate-400'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setBoardScope('allTime')}
                className={`min-h-8.5 rounded-lg px-2.5 text-xs font-bold ${
                  boardScope === 'allTime'
                    ? 'bg-slate-700 text-amber-300'
                    : 'bg-slate-800/60 text-slate-400'
                }`}
              >
                All-Time
              </button>
            </div>
            <button
              type="button"
              onClick={() => void loadBoards(boardScope)}
              className="min-h-8.5 rounded-lg bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-300"
            >
              Refresh
            </button>
          </div>

          {loadingBoards ? (
            <div className="py-4 text-center text-xs text-slate-400">
              Loading rankings...
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-xl bg-slate-800/60 px-3 py-4 text-center text-xs text-slate-400">
              No runners on the board yet — claim the first leg!
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {entries.map((entry: LeaderboardEntryView, idx: number) => (
                <div
                  key={`${boardScope}-${entry.username}-${idx}`}
                  className="flex items-center justify-between rounded-xl bg-slate-800/80 px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-bold text-white">
                      #{entry.rankPosition ?? entry.rank ?? idx + 1} u/
                      {entry.username}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {entry.rankTitle ?? 'Runner'} • {entry.streak ?? 0}d
                      streak
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-xs font-bold text-amber-300">
                    {entry.points} pts
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}