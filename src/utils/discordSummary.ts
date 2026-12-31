import { DashboardState } from '../types';
import { computePollStandings } from './pollHelpers';
import {
  computeChosenSchedules,
  formatParticipantDateTime,
} from './scheduleStats';

export function buildDiscordSummary(state: DashboardState): string {
  const { sortedGames, totalVotes, leaders, isTie, maxVotes, leaderPercentage } =
    computePollStandings(state.games);
  const schedules = computeChosenSchedules(state.participants);

  const attending = state.participants.filter((p) => p.status === 'attending');
  const interested = state.participants.filter((p) => p.status === 'interested');

  const lines: string[] = [];

  lines.push(`# ${state.eventTitle}`);
  lines.push(`**When:** ${state.eventDateTime}`);
  if (state.googleFormUrl.trim()) {
    lines.push(`**RSVP & Poll Form:** ${state.googleFormUrl.trim()}`);
  }
  lines.push('');

  if (schedules.slots.length > 0) {
    if (schedules.unanimousSlot) {
      lines.push(
        `**Date & Time Everyone Picked:** ${schedules.unanimousSlot.fullLabel} (${schedules.unanimousSlot.count}/${schedules.totalRespondentsWithSchedule})`
      );
    } else {
      lines.push('### Chosen Dates & Times');
      schedules.slots.forEach((slot) => {
        const who = slot.participants.map((p) => p.username).join(', ');
        lines.push(
          `- **${slot.fullLabel}** — ${slot.count}/${schedules.totalRespondentsWithSchedule} (${who})`
        );
      });
    }
    lines.push('');
  }

  if (leaders.length === 0) {
    lines.push('**Current Poll Leader:** No votes cast yet');
  } else if (isTie) {
    const tiedNames = leaders.map((g) => g.name).join(' / ');
    lines.push(
      `**Current Poll Leader (Tie):** ${tiedNames} — ${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'} each (${leaderPercentage}%)`
    );
  } else {
    lines.push(
      `**Current Poll Leader:** ${leaders[0].name} — ${maxVotes} ${maxVotes === 1 ? 'vote' : 'votes'} (${leaderPercentage}%)`
    );
  }

  lines.push('');
  lines.push(
    `### Game Poll Standings (${totalVotes} total ${totalVotes === 1 ? 'vote' : 'votes'})`
  );
  if (sortedGames.length === 0) {
    lines.push('- No games added to the poll yet.');
  } else {
    sortedGames.forEach((game, idx) => {
      const pct = totalVotes > 0 ? Math.round((game.votes / totalVotes) * 100) : 0;
      const leaderMarker = maxVotes > 0 && game.votes === maxVotes ? ' *(Leading)*' : '';
      lines.push(
        `${idx + 1}. **${game.name}** — ${game.votes} ${game.votes === 1 ? 'vote' : 'votes'} (${pct}%)${leaderMarker}`
      );
    });
  }

  lines.push('');
  lines.push(`### Attending (${attending.length})`);
  if (attending.length === 0) {
    lines.push('- None confirmed yet');
  } else {
    attending.forEach((p) => {
      const sched = formatParticipantDateTime(
        p.preferredDate,
        p.preferredTime,
        p.preferredDay
      );
      const schedText = sched ? ` [${sched}]` : '';
      const gameList = p.games.length > 0 ? ` — ${p.games.join(', ')}` : '';
      const noteText = p.notes.trim() ? ` _(${p.notes.trim()})_` : '';
      lines.push(`- **${p.username}**${schedText}${gameList}${noteText}`);
    });
  }

  lines.push('');
  lines.push(`### Interested (${interested.length})`);
  if (interested.length === 0) {
    lines.push('- None listed');
  } else {
    interested.forEach((p) => {
      const sched = formatParticipantDateTime(
        p.preferredDate,
        p.preferredTime,
        p.preferredDay
      );
      const schedText = sched ? ` [${sched}]` : '';
      const gameList = p.games.length > 0 ? ` — ${p.games.join(', ')}` : '';
      const noteText = p.notes.trim() ? ` _(${p.notes.trim()})_` : '';
      lines.push(`- **${p.username}**${schedText}${gameList}${noteText}`);
    });
  }

  return lines.join('\n');
}
