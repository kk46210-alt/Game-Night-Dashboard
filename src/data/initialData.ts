import { DashboardState } from '../types';

export const STORAGE_KEY = 'game-night-dashboard:v3';

const LEGACY_FILLER_IDS = new Set([
  'part-1',
  'part-2',
  'part-3',
  'part-4',
  'part-5',
  'part-6',
]);

const LEGACY_FILLER_USERNAMES = new Set([
  'kieran.gg',
  'mira_val',
  'devon.exe',
  'tessa_k',
  'marcus_d',
  'nora.plays',
]);

export function createInitialState(): DashboardState {
  const baseTime = 1735600000000;
  return {
    eventTitle: 'Friday Game Night',
    eventDateTime: 'Date & time TBD',
    googleFormUrl: '',
    syncUrl: '',
    games: [
      { id: 'game-jackbox', name: 'Jackbox Party Pack 10', votes: 0, createdAt: baseTime + 1 },
      { id: 'game-lethal', name: 'Lethal Company', votes: 0, createdAt: baseTime + 2 },
      { id: 'game-helldivers', name: 'Helldivers 2', votes: 0, createdAt: baseTime + 3 },
      { id: 'game-gartic', name: 'Gartic Phone', votes: 0, createdAt: baseTime + 4 },
      { id: 'game-overcooked', name: 'Overcooked! All You Can Eat', votes: 0, createdAt: baseTime + 5 },
    ],
    participants: [],
  };
}

export function loadDashboardState(): DashboardState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    const fallback = createInitialState();

    const cleanedParticipants = Array.isArray(parsed.participants)
      ? parsed.participants
          .filter(
            (p): p is DashboardState['participants'][number] =>
              Boolean(p) &&
              typeof p.id === 'string' &&
              typeof p.username === 'string' &&
              (p.status === 'attending' || p.status === 'interested') &&
              Array.isArray(p.games) &&
              // Automatically strip previously seeded filler participants
              !(
                LEGACY_FILLER_IDS.has(p.id) &&
                LEGACY_FILLER_USERNAMES.has(p.username.trim().toLowerCase())
              )
          )
          .map((p) => ({
            ...p,
            preferredDate: typeof p.preferredDate === 'string' ? p.preferredDate : '',
            preferredDay: typeof p.preferredDay === 'string' ? p.preferredDay : '',
            preferredTime: typeof p.preferredTime === 'string' ? p.preferredTime : '',
          }))
      : [];

    return {
      eventTitle:
        typeof parsed.eventTitle === 'string' && parsed.eventTitle.trim().length > 0
          ? parsed.eventTitle
          : fallback.eventTitle,
      eventDateTime:
        typeof parsed.eventDateTime === 'string' && parsed.eventDateTime.trim().length > 0
          ? parsed.eventDateTime
          : fallback.eventDateTime,
      googleFormUrl:
        typeof parsed.googleFormUrl === 'string' ? parsed.googleFormUrl : '',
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
      participants: cleanedParticipants,
    };
  } catch {
    return createInitialState();
  }
}

export function saveDashboardState(state: DashboardState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}
