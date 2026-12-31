import React from 'react';
import { Participant, PollGame } from '../types';
import { computePollStandings } from '../utils/pollHelpers';
import { computeChosenSchedules } from '../utils/scheduleStats';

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

  const schedules = computeChosenSchedules(participants);

  let leaderHeadline = 'No votes yet';
  let leaderSubtext = games.length === 0 ? 'Add games to begin polling' : 'Cast votes below';

  if (leaders.length === 1) {
    leaderHeadline = leaders[0].name;
    leaderSubtext = `${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'} · ${leaderPercentage}% of poll`;
  } else if (isTie) {
    leaderHeadline = 'Tie';
    leaderSubtext = `${leaders.length} games tied at ${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'}`;
  }

  let scheduleKicker = 'Chosen Dates & Times';
  let scheduleHeadline = 'No times yet';
  let scheduleSubtext = 'Sync responses or add below';

  if (schedules.unanimousSlot) {
    scheduleKicker = 'Everyone Picked';
    scheduleHeadline = schedules.unanimousSlot.fullLabel;
    scheduleSubtext = `All ${schedules.totalRespondentsWithSchedule} ${
      schedules.totalRespondentsWithSchedule === 1 ? 'response agrees' : 'responses agree'
    }`;
  } else if (schedules.topSlots.length === 1 && schedules.topSlots[0].count > 1) {
    scheduleKicker = 'Top Chosen Time';
    scheduleHeadline = schedules.topSlots[0].fullLabel;
    scheduleSubtext = `${schedules.topSlots[0].count} of ${schedules.totalRespondentsWithSchedule} picked · ${schedules.slots.length} total slots`;
  } else if (schedules.slots.length > 0) {
    scheduleKicker = 'Chosen Dates & Times';
    scheduleHeadline = `${schedules.slots.length} ${
      schedules.slots.length === 1 ? 'slot' : 'slots'
    } picked`;
    scheduleSubtext = `Across ${schedules.totalRespondentsWithSchedule} ${
      schedules.totalRespondentsWithSchedule === 1 ? 'response' : 'responses'
    } · see list below`;
  }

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

      {/* Chosen Dates & Times Summary */}
      <a
        href="#chosen-schedules"
        className={`block rounded-xl border p-4 sm:p-5 backdrop-blur-sm min-w-0 sm:col-span-2 lg:col-span-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
          schedules.unanimousSlot
            ? 'bg-emerald-950/25 border-emerald-500/30 hover:border-emerald-400/50'
            : 'bg-violet-950/25 border-violet-400/25 hover:border-violet-400/45'
        }`}
      >
        <p
          className={`text-xs font-medium ${
            schedules.unanimousSlot ? 'text-emerald-300' : 'text-violet-300'
          }`}
        >
          {scheduleKicker}
        </p>
        <p
          title={scheduleHeadline}
          className="mt-2 font-display text-lg xl:text-xl font-bold tracking-tight text-zinc-50 truncate leading-9 tabular-nums"
        >
          {scheduleHeadline}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400 truncate tabular-nums">
          {scheduleSubtext}
        </p>
      </a>
    </section>
  );
};
