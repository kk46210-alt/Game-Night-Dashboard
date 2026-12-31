import { useCallback, useEffect, useRef, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { OverviewStats } from './components/OverviewStats';
import { ParticipantModal } from './components/ParticipantModal';
import { ParticipantsRoster } from './components/ParticipantsRoster';
import { PollSection } from './components/PollSection';
import { ResetConfirmModal } from './components/ResetConfirmModal';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { ToastContainer } from './components/ToastContainer';
import {
  createSampleState,
  loadDashboardState,
  saveDashboardState,
} from './data/initialData';
import {
  DashboardState,
  Participant,
  RsvpStatus,
  SyncState,
  ToastMessage,
} from './types';
import { buildDiscordSummary } from './utils/discordSummary';
import {
  fetchResponsesFromGoogleSheet,
  syncGamesToGoogleForm,
} from './utils/formSync';
import { createId } from './utils/pollHelpers';

export default function App() {
  const [state, setState] = useState<DashboardState>(() => loadDashboardState());
  const [syncState, setSyncState] = useState<SyncState>({
    status: 'idle',
    lastSyncedAt: null,
    errorMessage: null,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [justCopied, setJustCopied] = useState(false);
  const [syncingResponses, setSyncingResponses] = useState(false);

  // Modal states
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const syncRequestCounter = useRef(0);

  // Persist every state change to localStorage
  useEffect(() => {
    saveDashboardState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, variant: ToastMessage['variant'], description?: string) => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, variant, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const triggerFormSync = useCallback(
    async (webAppUrl: string, gameNames: string[]) => {
      const trimmedUrl = webAppUrl.trim();
      if (!trimmedUrl) return;

      const requestId = ++syncRequestCounter.current;
      setSyncState((prev) => ({
        ...prev,
        status: 'syncing',
        errorMessage: null,
      }));

      const result = await syncGamesToGoogleForm(trimmedUrl, gameNames);
      // Ignore stale responses if a newer sync started in the meantime
      if (requestId !== syncRequestCounter.current) return;

      if (result.ok) {
        const timestamp = new Date().toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        });
        setSyncState({
          status: 'synced',
          lastSyncedAt: timestamp,
          errorMessage: null,
        });
        pushToast(
          'Form Synced ✓',
          'success',
          `Sent ${gameNames.length} ${gameNames.length === 1 ? 'game' : 'games'} to Google Form.`
        );
      } else {
        setSyncState((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: result.error,
        }));
        pushToast('Sync Failed', 'error', result.error);
      }
    },
    [pushToast]
  );

  // Header actions
  const handleUpdateTitle = (eventTitle: string) => {
    setState((prev) => ({ ...prev, eventTitle }));
  };

  const handleUpdateDateTime = (eventDateTime: string) => {
    setState((prev) => ({ ...prev, eventDateTime }));
  };

  const handleCopySummary = async () => {
    const markdown = buildDiscordSummary(state);
    let copied = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(markdown);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = markdown;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setJustCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setJustCopied(false), 2200);
      pushToast(
        'Discord summary copied',
        'success',
        'Ready to paste into your Discord channel.'
      );
    } else {
      pushToast(
        'Clipboard unavailable',
        'error',
        'Your browser blocked clipboard access.'
      );
    }
  };

  // Poll actions
  const handleAddGame = (rawName: string): { ok: boolean; error?: string } => {
    const name = rawName.trim();
    const exists = state.games.some(
      (g) => g.name.toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      return { ok: false, error: `"${name}" is already in the poll.` };
    }

    const nextGames = [
      ...state.games,
      {
        id: createId('game'),
        name,
        votes: 0,
        createdAt: Date.now(),
      },
    ];

    setState((prev) => ({ ...prev, games: nextGames }));

    if (state.syncUrl.trim()) {
      void triggerFormSync(
        state.syncUrl,
        nextGames.map((g) => g.name)
      );
    }
    return { ok: true };
  };

  const handleVote = (id: string, delta: 1 | -1) => {
    setState((prev) => ({
      ...prev,
      games: prev.games.map((g) =>
        g.id === id ? { ...g, votes: Math.max(0, g.votes + delta) } : g
      ),
    }));
  };

  const handleRemoveGame = (id: string) => {
    const removed = state.games.find((g) => g.id === id);
    const nextGames = state.games.filter((g) => g.id !== id);
    setState((prev) => ({ ...prev, games: nextGames }));

    if (state.syncUrl.trim()) {
      void triggerFormSync(
        state.syncUrl,
        nextGames.map((g) => g.name)
      );
    } else if (removed) {
      pushToast(`Removed "${removed.name}"`, 'info');
    }
  };

  const handleManualSync = () => {
    if (!state.syncUrl.trim()) {
      setSyncModalOpen(true);
      return;
    }
    void triggerFormSync(
      state.syncUrl,
      state.games.map((g) => g.name)
    );
  };

  const handleSaveSyncUrl = (url: string, syncImmediately: boolean) => {
    setState((prev) => ({ ...prev, syncUrl: url }));
    if (!url) {
      setSyncState({ status: 'idle', lastSyncedAt: null, errorMessage: null });
      pushToast('Google Form sync disconnected', 'info');
      return;
    }
    if (syncImmediately) {
      void triggerFormSync(
        url,
        state.games.map((g) => g.name)
      );
    } else {
      setSyncState((prev) => ({ ...prev, status: 'idle', errorMessage: null }));
      pushToast('Sync URL saved', 'success', 'New poll changes will auto-sync.');
    }
  };

  const handleSyncResponses = useCallback(
    async (urlOverride?: string) => {
      const targetUrl = (urlOverride ?? state.syncUrl).trim();
      if (!targetUrl) {
        setSyncModalOpen(true);
        return;
      }

      setSyncingResponses(true);
      const result = await fetchResponsesFromGoogleSheet(targetUrl);
      setSyncingResponses(false);

      if (!result.ok) {
        pushToast('Response Sync Failed', 'error', result.error);
        return;
      }

      if (result.participants.length === 0) {
        pushToast(
          'No responses found',
          'info',
          'The Sheet returned 0 rows with a Discord Username column.'
        );
        return;
      }

      setState((prev) => {
        const merged = [...prev.participants];
        for (const incoming of result.participants) {
          const existingIdx = merged.findIndex(
            (p) => p.username.toLowerCase() === incoming.username.toLowerCase()
          );
          if (existingIdx >= 0) {
            const existing = merged[existingIdx];
            merged[existingIdx] = {
              ...existing,
              status: incoming.status,
              games: incoming.games.length > 0 ? incoming.games : existing.games,
              notes: incoming.notes || existing.notes,
              preferredDay: incoming.preferredDay || existing.preferredDay,
              preferredTime: incoming.preferredTime || existing.preferredTime,
            };
          } else {
            merged.push({
              id: createId('part'),
              username: incoming.username,
              status: incoming.status,
              games: incoming.games,
              notes: incoming.notes,
              preferredDay: incoming.preferredDay,
              preferredTime: incoming.preferredTime,
            });
          }
        }
        return { ...prev, participants: merged };
      });

      pushToast(
        'Responses Synced ✓',
        'success',
        `Imported ${result.participants.length} ${
          result.participants.length === 1 ? 'response' : 'responses'
        } from Google Sheet.`
      );
    },
    [pushToast, state.syncUrl]
  );

  // Participant actions
  const handleToggleParticipantStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id
          ? { ...p, status: p.status === 'attending' ? 'interested' : 'attending' }
          : p
      ),
    }));
  };

  const handleSaveParticipant = (data: {
    id?: string;
    username: string;
    status: RsvpStatus;
    games: string[];
    notes: string;
    preferredDay: string;
    preferredTime: string;
  }) => {
    if (data.id) {
      setState((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === data.id
            ? {
                ...p,
                username: data.username,
                status: data.status,
                games: data.games,
                notes: data.notes,
                preferredDay: data.preferredDay,
                preferredTime: data.preferredTime,
              }
            : p
        ),
      }));
      pushToast(`Updated ${data.username}`, 'success');
    } else {
      const newParticipant: Participant = {
        id: createId('part'),
        username: data.username,
        status: data.status,
        games: data.games,
        notes: data.notes,
        preferredDay: data.preferredDay,
        preferredTime: data.preferredTime,
      };
      setState((prev) => ({
        ...prev,
        participants: [newParticipant, ...prev.participants],
      }));
      pushToast(`Added ${data.username}`, 'success');
    }
  };

  const handleDeleteParticipant = (id: string) => {
    const target = state.participants.find((p) => p.id === id);
    setState((prev) => ({
      ...prev,
      participants: prev.participants.filter((p) => p.id !== id),
    }));
    if (target) {
      pushToast(`Removed ${target.username}`, 'info');
    }
  };

  // Reset actions
  const handleConfirmReset = (options: {
    clearParticipants: boolean;
    resetVotes: boolean;
    clearGames: boolean;
  }) => {
    const nextGames = options.clearGames
      ? []
      : options.resetVotes
      ? state.games.map((g) => ({ ...g, votes: 0 }))
      : state.games;

    const nextParticipants = options.clearParticipants ? [] : state.participants;

    setState((prev) => ({
      ...prev,
      games: nextGames,
      participants: nextParticipants,
    }));

    if (options.clearGames && state.syncUrl.trim()) {
      void triggerFormSync(state.syncUrl, []);
    }

    pushToast('Session reset', 'info', 'Ready for the next game night.');
  };

  const handleRestoreSampleData = () => {
    const sample = createSampleState();
    setState((prev) => ({
      ...sample,
      syncUrl: prev.syncUrl,
    }));
    pushToast('Sample data restored', 'info');
  };

  return (
    <div className="min-h-screen bg-zinc-950 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.11),_transparent_55%)] text-zinc-100">
      <HeaderBar
        eventTitle={state.eventTitle}
        eventDateTime={state.eventDateTime}
        hasSyncUrl={state.syncUrl.trim().length > 0}
        onUpdateTitle={handleUpdateTitle}
        onUpdateDateTime={handleUpdateDateTime}
        onOpenSyncSettings={() => setSyncModalOpen(true)}
        onCopySummary={handleCopySummary}
        onOpenResetModal={() => setResetModalOpen(true)}
        justCopied={justCopied}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <OverviewStats participants={state.participants} games={state.games} />

        <PollSection
          games={state.games}
          syncUrl={state.syncUrl}
          syncState={syncState}
          onAddGame={handleAddGame}
          onVote={handleVote}
          onRemoveGame={handleRemoveGame}
          onManualSync={handleManualSync}
        />

        <ParticipantsRoster
          participants={state.participants}
          syncingResponses={syncingResponses}
          onToggleStatus={handleToggleParticipantStatus}
          onAddClick={() => {
            setEditingParticipant(null);
            setParticipantModalOpen(true);
          }}
          onEditClick={(participant) => {
            setEditingParticipant(participant);
            setParticipantModalOpen(true);
          }}
          onDeleteClick={handleDeleteParticipant}
          onSyncResponses={() => void handleSyncResponses()}
        />
      </main>

      <footer className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pb-10 pt-2">
        <p className="text-xs text-zinc-500 text-center sm:text-left">
          Game Night Dashboard · Changes save automatically to your browser.
        </p>
      </footer>

      <ParticipantModal
        isOpen={participantModalOpen}
        participant={editingParticipant}
        pollGames={state.games}
        onClose={() => {
          setParticipantModalOpen(false);
          setEditingParticipant(null);
        }}
        onSave={handleSaveParticipant}
      />

      <SyncSettingsModal
        isOpen={syncModalOpen}
        syncUrl={state.syncUrl}
        lastSyncedAt={syncState.lastSyncedAt}
        syncingResponses={syncingResponses}
        onClose={() => setSyncModalOpen(false)}
        onSaveUrl={handleSaveSyncUrl}
        onSyncResponses={handleSyncResponses}
      />

      <ResetConfirmModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        onConfirmReset={handleConfirmReset}
        onRestoreSampleData={handleRestoreSampleData}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
