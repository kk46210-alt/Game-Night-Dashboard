export type RsvpStatus = 'attending' | 'interested';

export interface PollGame {
  id: string;
  name: string;
  votes: number;
  createdAt: number;
}

export interface Participant {
  id: string;
  username: string;
  status: RsvpStatus;
  games: string[];
  notes: string;
  preferredDay?: string;
  preferredTime?: string;
}

export interface DashboardState {
  eventTitle: string;
  eventDateTime: string;
  games: PollGame[];
  participants: Participant[];
  syncUrl: string;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorMessage: string | null;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}
