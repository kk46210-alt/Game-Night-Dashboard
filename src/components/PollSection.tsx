import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { PollGame, SyncState } from '../types';
import { computePollStandings } from '../utils/pollHelpers';

interface PollSectionProps {
  games: PollGame[];
  syncUrl: string;
  syncState: SyncState;
  onAddGame: (name: string) => { ok: boolean; error?: string };
  onVote: (id: string, delta: 1 | -1) => void;
  onRemoveGame: (id: string) => void;
  onManualSync: () => void;
}

export const PollSection: React.FC<PollSectionProps> = ({
  games,
  syncUrl,
  syncState,
  onAddGame,
  onVote,
  onRemoveGame,
  onManualSync,
}) => {
  const [newGameName, setNewGameName] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const { sortedGames, totalVotes, maxVotes, leaders, isTie, leaderPercentage } =
    computePollStandings(games);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGameName.trim();
    if (!trimmed) {
      setInputError('Enter a game title to add it to the poll.');
      return;
    }
    const result = onAddGame(trimmed);
    if (!result.ok) {
      setInputError(result.error ?? 'Could not add game.');
      return;
    }
    setNewGameName('');
    setInputError(null);
  };

  return (
    <section
      aria-labelledby="poll-section-heading"
      className="rounded-2xl bg-zinc-900/70 border border-white/[0.08] p-5 sm:p-6 backdrop-blur-sm"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="poll-section-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-50"
          >
            Game Night Poll
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400 tabular-nums">
            <span>
              {games.length} suggested {games.length === 1 ? 'game' : 'games'}
            </span>
            <span className="mx-1.5 text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span>
              {totalVotes} total {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sync Status Badge */}
          {syncState.status === 'syncing' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 border border-indigo-400/25 px-3 py-1 text-xs font-medium text-indigo-300 whitespace-nowrap">
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              <span>Syncing Form…</span>
            </span>
          )}
          {syncState.status === 'synced' && (
            <span
              title={
                syncState.lastSyncedAt
                  ? `Last synced at ${syncState.lastSyncedAt}`
                  : undefined
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-xs font-medium text-emerald-300 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>Form Synced ✓</span>
            </span>
          )}
          {syncState.status === 'error' && (
            <span
              title={syncState.errorMessage ?? 'Sync failed'}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-500/25 px-3 py-1 text-xs font-medium text-rose-300 whitespace-nowrap"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Sync Failed</span>
            </span>
          )}
          {syncState.status === 'idle' && syncUrl.trim().length > 0 && (
            <span className="text-xs text-zinc-400 whitespace-nowrap">
              Auto-sync ready
            </span>
          )}

          {/* Manual Sync Now Button */}
          <button
            type="button"
            onClick={onManualSync}
            disabled={syncState.status === 'syncing'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-800/90 border border-white/[0.1] px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 hover:border-indigo-400/40 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-indigo-400 shrink-0 ${
                syncState.status === 'syncing' ? 'animate-spin' : ''
              }`}
            />
            <span>Sync Now</span>
          </button>
        </div>
      </div>

      {/* Currently Winning Banner */}
      <div className="mt-5 rounded-xl bg-gradient-to-r from-indigo-500/15 via-violet-500/10 to-zinc-900/50 border border-indigo-400/25 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300"
              aria-hidden="true"
            >
              <Trophy className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-indigo-300">
                {leaders.length === 0
                  ? 'Poll Open'
                  : isTie
                  ? 'Currently Tied for 1st'
                  : 'Currently Winning'}
              </p>
              <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-zinc-50 truncate">
                {leaders.length === 0
                  ? 'No votes cast yet'
                  : isTie
                  ? leaders.map((g) => g.name).join(' / ')
                  : leaders[0].name}
              </p>
            </div>
          </div>

          {leaders.length > 0 && (
            <div className="flex items-baseline gap-2 pl-12 sm:pl-0 shrink-0 font-mono tabular-nums">
              <span className="text-lg sm:text-xl font-semibold text-indigo-200">
                {maxVotes} {maxVotes === 1 ? 'vote' : 'votes'}
              </span>
              <span className="text-xs text-zinc-400">
                {isTie ? `each · ${leaderPercentage}%` : `· ${leaderPercentage}% of votes`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Submit Suggested Game Bar */}
      <form onSubmit={handleSubmit} className="mt-5" noValidate>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <input
              type="text"
              value={newGameName}
              onChange={(e) => {
                setNewGameName(e.target.value);
                if (inputError) setInputError(null);
              }}
              placeholder="Suggest a game to add to the poll (e.g., Rocket League, Among Us)..."
              aria-label="Suggested game name"
              maxLength={80}
              className="h-11 w-full rounded-lg bg-zinc-950/80 border border-white/[0.1] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 active:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add to Poll</span>
          </button>
        </div>
        {inputError && (
          <p className="mt-2 text-xs text-rose-400" role="alert">
            {inputError}
          </p>
        )}
      </form>

      {/* Live Poll List */}
      <div className="mt-5">
        {sortedGames.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 px-6 py-10 text-center">
            <p className="text-sm font-medium text-zinc-300">No games in the poll yet</p>
            <p className="mt-1 text-xs text-zinc-500">
              Add your first suggested game above to kick off voting.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {sortedGames.map((game, index) => {
              const percentage =
                totalVotes > 0 ? Math.round((game.votes / totalVotes) * 100) : 0;
              const barRatio = totalVotes > 0 ? game.votes / totalVotes : 0;
              const isLeader = maxVotes > 0 && game.votes === maxVotes;

              return (
                <li
                  key={game.id}
                  className="py-3.5 first:pt-4 last:pb-1 transition-colors"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {/* Rank + Name + Progress Bar */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <span
                            className={`font-mono text-xs font-medium tabular-nums shrink-0 ${
                              isLeader ? 'text-indigo-400' : 'text-zinc-500'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          <span
                            className={`text-sm sm:text-base font-semibold truncate ${
                              isLeader ? 'text-zinc-50' : 'text-zinc-200'
                            }`}
                          >
                            {game.name}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
                          <span
                            className={`text-xs sm:text-sm font-semibold ${
                              isLeader ? 'text-indigo-300' : 'text-zinc-300'
                            }`}
                          >
                            {game.votes} {game.votes === 1 ? 'vote' : 'votes'}
                          </span>
                          <span className="text-xs text-zinc-500 w-10 text-right">
                            {percentage}%
                          </span>
                        </div>
                      </div>

                      {/* Compositor-animated horizontal progress bar */}
                      <div
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-800/90"
                        role="progressbar"
                        aria-valuenow={percentage}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${game.name} poll share`}
                      >
                        <div
                          className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out ${
                            isLeader
                              ? 'bg-gradient-to-r from-indigo-500 to-violet-400'
                              : 'bg-indigo-500/60'
                          }`}
                          style={{ transform: `scaleX(${barRatio})` }}
                        />
                      </div>
                    </div>

                    {/* Vote / Decrement / Remove Controls */}
                    <div className="flex items-center gap-1.5 sm:pl-4 shrink-0">
                      <button
                        type="button"
                        onClick={() => onVote(game.id, 1)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-3 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/25 hover:text-white active:bg-indigo-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" />
                        <span>Vote</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onVote(game.id, -1)}
                        disabled={game.votes <= 0}
                        aria-label={`Remove one vote from ${game.name}`}
                        title="Remove 1 vote"
                        className="inline-flex h-9 items-center justify-center gap-0.5 rounded-lg bg-zinc-800/80 border border-white/[0.08] px-2.5 text-xs font-mono font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
                      >
                        <Minus className="h-3 w-3 shrink-0" />
                        <span>1</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveGame(game.id)}
                        aria-label={`Remove ${game.name} from poll`}
                        title={`Remove ${game.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
