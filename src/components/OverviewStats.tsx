import React from 'react';
import { Participant, PollGame } from '../types';
import { computePollStandings } from '../utils/pollHelpers';
import { computeScheduleSummary } from '../utils/scheduleStats';

interface OverviewStatsProps {
  participants: Participant[];
  games: PollGame[];
}

export const OverviewStats: React.FC<OverviewStatsProps> = ({
  participants,
  games,
}) => {
  const totalResponses = participants.length;
  const attendingCount = participants.filter((p) => p.status === 'attending').length;
  const interestedCount = participants.filter((p) => p.status === 'interested').length;

  const attendingPct =
    totalResponses > 0 ? Math.round((attendingCount / totalResponses) * 100) : 0;
  const interestedPct =
    totalResponses > 0 ? Math.round((interestedCount / totalResponses) * 100) : 0;

  const { totalVotes, leaders, isTie, maxVotes, leaderPercentage } =
    computePollStandings(games);

  const schedule = computeScheduleSummary(participants);

  let leaderHeadline = 'No votes yet';
  let leaderSubtext = games.length === 0 ? 'Add games to begin polling' : 'Cast votes below';

  if (leaders.length === 1) {
    leaderHeadline = leaders[0].name;
    leaderSubtext = `${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'} · ${leaderPercentage}% of poll`;
  } else if (isTie) {
    leaderHeadline = 'Tie';
    leaderSubtext = `${leaders.length} games tied at ${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'}`;
  }

  let scheduleHeadline = 'No times yet';
  if (schedule.medianDayShort && schedule.medianTimeFormatted) {
    scheduleHeadline = `${schedule.medianDayShort} · ${schedule.medianTimeFormatted}`;
  } else if (schedule.medianDay) {
    scheduleHeadline = schedule.medianDay;
  } else if (schedule.medianTimeFormatted) {
    scheduleHeadline = schedule.medianTimeFormatted;
  }

  const hasDifferentMostVotedDay = Boolean(
    schedule.medianDay &&
      schedule.mostPopularDay &&
      schedule.mostPopularDay !== schedule.medianDay
  );

  const scheduleTooltip =
    schedule.medianDay && schedule.medianTimeFormatted
      ? `Median: ${schedule.medianDay} at ${schedule.medianTimeFormatted}`
      : scheduleHeadline;

  return (
    <section
      aria-label="Session overview"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5"
    >
      {/* Total Responses */}
      <div className="rounded-xl bg-zinc-900/75 border border-white/[0.08] p-4 sm:p-5 backdrop-blur-sm">
        <p className="text-xs font-medium text-zinc-400">Total Responses</p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-zinc-50 tabular-nums">
          {totalResponses}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400 tabular-nums">
          {games.length} {games.length === 1 ? 'game' : 'games'} · {totalVotes}{' '}
          {totalVotes === 1 ? 'vote' : 'votes'}
        </p>
      </div>

      {/* Attending */}
      <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/20 p-4 sm:p-5 backdrop-blur-sm">
        <p className="text-xs font-medium text-emerald-300">Attending</p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-emerald-400 tabular-nums">
          {attendingCount}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400 tabular-nums">
          {attendingPct}% confirmed in roster
        </p>
      </div>

      {/* Interested */}
      <div className="rounded-xl bg-amber-950/20 border border-amber-500/20 p-4 sm:p-5 backdrop-blur-sm">
        <p className="text-xs font-medium text-amber-300">Interested</p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-amber-400 tabular-nums">
          {interestedCount}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400 tabular-nums">
          {interestedPct}% tentative RSVPs
        </p>
      </div>

      {/* Poll Leader */}
      <div className="rounded-xl bg-indigo-950/25 border border-indigo-400/25 p-4 sm:p-5 backdrop-blur-sm min-w-0">
        <p className="text-xs font-medium text-indigo-300">Poll Leader</p>
        <p
          title={isTie ? leaders.map((g) => g.name).join(' / ') : leaderHeadline}
          className="mt-2 font-display text-lg xl:text-xl font-bold tracking-tight text-zinc-50 truncate leading-9"
        >
          {leaderHeadline}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400 truncate tabular-nums">
          {leaderSubtext}
        </p>
      </div>

      {/* Median Schedule / Best Time */}
      <div className="rounded-xl bg-violet-950/25 border border-violet-400/25 p-4 sm:p-5 backdrop-blur-sm min-w-0 sm:col-span-2 lg:col-span-1">
        <p className="text-xs font-medium text-violet-300">Median Schedule</p>
        <p
          title={scheduleTooltip}
          className="mt-2 font-display text-lg xl:text-xl font-bold tracking-tight text-zinc-50 truncate leading-9 tabular-nums"
        >
          {scheduleHeadline}
        </p>
        {schedule.responseCount === 0 ? (
          <p className="mt-1.5 text-xs text-zinc-400">
            Add preferred times below
          </p>
        ) : (
          <div className="mt-1.5 space-y-0.5 text-xs text-zinc-400">
            {hasDifferentMostVotedDay && (
              <p className="truncate text-[11px] text-violet-200/85">
                Median: {schedule.medianDay} · Most voted: {schedule.mostPopularDay}
              </p>
            )}
            <p className="tabular-nums">
              Based on {schedule.responseCount}{' '}
              {schedule.responseCount === 1 ? 'response' : 'responses'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
