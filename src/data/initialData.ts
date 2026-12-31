import { DashboardState } from '../types';

export const STORAGE_KEY = 'game-night-dashboard:v1';

export function createSampleState(): DashboardState {
  const baseTime = 1735600000000;
  return {
    eventTitle: 'Friday Game Night',
    eventDateTime: 'Fri, Jan 2 · 8:00 PM EST',
    syncUrl: '',
    games: [
      { id: 'game-jackbox', name: 'Jackbox Party Pack 10', votes: 5, createdAt: baseTime + 1 },
      { id: 'game-lethal', name: 'Lethal Company', votes: 4, createdAt: baseTime + 2 },
      { id: 'game-helldivers', name: 'Helldivers 2', votes: 3, createdAt: baseTime + 3 },
      { id: 'game-gartic', name: 'Gartic Phone', votes: 2, createdAt: baseTime + 4 },
      { id: 'game-overcooked', name: 'Overcooked! All You Can Eat', votes: 1, createdAt: baseTime + 5 },
    ],
    participants: [
      {
        id: 'part-1',
        username: 'kieran.gg',
        status: 'attending',
        games: ['Jackbox Party Pack 10', 'Lethal Company'],
        notes: 'PC · Hosting the lobby & streaming to VC',
        preferredDay: 'Friday',
        preferredTime: '20:00',
      },
      {
        id: 'part-2',
        username: 'mira_val',
        status: 'attending',
        games: ['Lethal Company', 'Helldivers 2'],
        notes: 'Steam · Ready right at 8:00 PM',
        preferredDay: 'Saturday',
        preferredTime: '20:30',
      },
      {
        id: 'part-3',
        username: 'devon.exe',
        status: 'attending',
        games: ['Jackbox Party Pack 10', 'Gartic Phone'],
        notes: 'Browser + Discord VC',
        preferredDay: 'Friday',
        preferredTime: '20:00',
      },
      {
        id: 'part-4',
        username: 'tessa_k',
        status: 'attending',
        games: ['Jackbox Party Pack 10', 'Overcooked! All You Can Eat'],
        notes: 'PS5 crossplay or Jackbox on mobile',
        preferredDay: 'Saturday',
        preferredTime: '19:30',
      },
      {
        id: 'part-5',
        username: 'marcus_d',
        status: 'interested',
        games: ['Helldivers 2', 'Lethal Company'],
        notes: 'Might join 20 mins late after dinner',
        preferredDay: 'Thursday',
        preferredTime: '21:00',
      },
      {
        id: 'part-6',
        username: 'nora.plays',
        status: 'interested',
        games: ['Gartic Phone', 'Jackbox Party Pack 10'],
        notes: 'Depends on evening shift wrap-up',
        preferredDay: 'Saturday',
        preferredTime: '20:30',
      },
    ],
  };
}

export function loadDashboardState(): DashboardState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleState();
    }
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    const fallback = createSampleState();
    const sampleById = new Map(fallback.participants.map((p) => [p.id, p]));

    return {
      eventTitle:
        typeof parsed.eventTitle === 'string' && parsed.eventTitle.trim().length > 0
          ? parsed.eventTitle
          : fallback.eventTitle,
      eventDateTime:
        typeof parsed.eventDateTime === 'string' && parsed.eventDateTime.trim().length > 0
          ? parsed.eventDateTime
          : fallback.eventDateTime,
      syncUrl: typeof parsed.syncUrl === 'string' ? parsed.syncUrl : '',
      games: Array.isArray(parsed.games)
        ? parsed.games.filter(
            (g): g is DashboardState['games'][number] =>
              Boolean(g) &&
              typeof g.id === 'string' &&
              typeof g.name === 'string' &&
              typeof g.votes === 'number'
          )
        : fallback.games,
      participants: Array.isArray(parsed.participants)
        ? parsed.participants
            .filter(
              (p): p is DashboardState['participants'][number] =>
                Boolean(p) &&
                typeof p.id === 'string' &&
                typeof p.username === 'string' &&
                (p.status === 'attending' || p.status === 'interested') &&
                Array.isArray(p.games)
            )
            .map((p) => {
              const sampleMatch = sampleById.get(p.id);
              const needsScheduleHydration =
                p.preferredDay === undefined &&
                p.preferredTime === undefined &&
                sampleMatch;
              return {
                ...p,
                preferredDay:
                  typeof p.preferredDay === 'string'
                    ? p.preferredDay
                    : needsScheduleHydration
                    ? sampleMatch.preferredDay
                    : '',
                preferredTime:
                  typeof p.preferredTime === 'string'
                    ? p.preferredTime
                    : needsScheduleHydration
                    ? sampleMatch.preferredTime
                    : '',
              };
            })
        : fallback.participants,
    };
  } catch {
    return createSampleState();
  }
}

export function saveDashboardState(state: DashboardState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
