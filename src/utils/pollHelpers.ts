import { PollGame } from '../types';

export interface PollStandings {
  sortedGames: PollGame[];
  totalVotes: number;
  maxVotes: number;
  leaders: PollGame[];
  isTie: boolean;
  leaderPercentage: number;
}

export function computePollStandings(games: PollGame[]): PollStandings {
  const sortedGames = [...games].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.name.localeCompare(b.name);
  });

  const totalVotes = sortedGames.reduce((sum, g) => sum + g.votes, 0);
  const maxVotes = sortedGames.length > 0 ? sortedGames[0].votes : 0;
  const leaders = maxVotes > 0 ? sortedGames.filter((g) => g.votes === maxVotes) : [];
  const isTie = leaders.length > 1;
  const leaderPercentage = totalVotes > 0 && maxVotes > 0 ? Math.round((maxVotes / totalVotes) * 100) : 0;

  return {
    sortedGames,
    totalVotes,
    maxVotes,
    leaders,
    isTie,
    leaderPercentage,
  };
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
