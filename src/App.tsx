import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';
import { ChosenSchedulesSection } from './components/ChosenSchedulesSection';
import { HeaderBar } from './components/HeaderBar';
import { OverviewStats } from './components/OverviewStats';
import { ParticipantModal } from './components/ParticipantModal';
import { ParticipantsRoster } from './components/ParticipantsRoster';
import { PollSection } from './components/PollSection';
import { ResetConfirmModal } from './components/ResetConfirmModal';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { ToastContainer } from './components/ToastContainer';
import { loadDashboardState, saveDashboardState } from './data/initialData';
import {
  DashboardState,
  Participant,
  PollGame,
  RsvpStatus,
  SyncState,
  ToastMessage,
} from './types';
import { buildDiscordSummary } from './utils/discordSummary';
import {
  extractGoogleSheetCsvUrl,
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
  const [copiedFormLink, setCopiedFormLink] = useState(false);
  const [syncingResponses, setSyncingResponses] = useState(false);

  // Modal states
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const syncRequestCounter = useRef(0);

  // Auto-save all state to localStorage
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
      const duration = variant === 'error' ? 7500 : 3600;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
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

  const handleSyncResponses = useCallback(
    async (
      syncUrlOverride?: string,
      silentIfEmpty = false
    ): Promise<{ ok: boolean; error?: string; count?: number }> => {
      const targetUrl = (syncUrlOverride ?? state.syncUrl).trim();
      if (!targetUrl) {
        setSyncModalOpen(true);
        return { ok: false, error: 'No sync URL configured.' };
      }

      setSyncingResponses(true);
      const result = await fetchResponsesFromGoogleSheet(targetUrl);
      setSyncingResponses(false);

      if (!result.ok) {
        pushToast('Response Sync Failed', 'error', result.error);
        return { ok: false, error: result.error };
      }

      // Replace roster strictly with the live responses pulled from the Sheet
      const syncedParticipants: Participant[] = result.participants.map(
        (incoming, idx) => ({
          id: `resp-${idx + 1}-${incoming.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          username: incoming.username,
          status: incoming.status,
          games: incoming.games,
          notes: incoming.notes,
          preferredDate: incoming.preferredDate,
          preferredDay: incoming.preferredDay,
          preferredTime: incoming.preferredTime,
        })
      );

      // Also tally poll votes from response game picks if any responses include games
      const responseGameCounts = new Map<string, { name: string; count: number }>();
      let hasAnyGamePicks = false;
      for (const p of syncedParticipants) {
        for (const gameName of p.games) {
          const trimmed = gameName.trim();
          if (!trimmed) continue;
          hasAnyGamePicks = true;
          const key = trimmed.toLowerCase();
          const prevEntry = responseGameCounts.get(key);
          if (prevEntry) {
            prevEntry.count += 1;
          } else {
            responseGameCounts.set(key, { name: trimmed, count: 1 });
          }
        }
      }

      setState((prev) => {
        let nextGames: PollGame[] = prev.games;
        if (hasAnyGamePicks) {
          const updatedGames: PollGame[] = prev.games.map((g) => {
            const match = responseGameCounts.get(g.name.toLowerCase());
            return { ...g, votes: match ? match.count : 0 };
          });
          const existingKeys = new Set(prev.games.map((g) => g.name.toLowerCase()));
          for (const [key, entry] of responseGameCounts.entries()) {
            if (!existingKeys.has(key)) {
              updatedGames.push({
                id: createId('game'),
                name: entry.name,
                votes: entry.count,
                createdAt: Date.now(),
              });
            }
          }
          nextGames = updatedGames;
        }

        return {
          ...prev,
          games: nextGames,
          participants: syncedParticipants,
        };
      });

      if (syncedParticipants.length === 0) {
        if (!silentIfEmpty) {
          pushToast(
            'No responses yet',
            'info',
            'Your linked Form/Sheet currently has 0 submitted responses.'
          );
        }
      } else {
        pushToast(
          'Responses Synced ✓',
          'success',
          `Loaded ${syncedParticipants.length} ${
            syncedParticipants.length === 1 ? 'response' : 'responses'
          } from Google Form.`
        );
      }

      return { ok: true, count: syncedParticipants.length };
    },
    [pushToast, state.syncUrl]
  );

  // Automatically pull live responses on page load when a Sync URL is already configured
  const didInitialAutoPull = useRef(false);
  useEffect(() => {
    if (!didInitialAutoPull.current && state.syncUrl.trim()) {
      didInitialAutoPull.current = true;
      void handleSyncResponses(state.syncUrl, true);
    }
  }, [handleSyncResponses, state.syncUrl]);

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopySummary = async () => {
    const markdown = buildDiscordSummary(state);
    const copied = await copyTextToClipboard(markdown);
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
      pushToast('Clipboard unavailable', 'error', 'Your browser blocked clipboard access.');
    }
  };

  const handleCopyFormLink = async () => {
    const url = state.googleFormUrl.trim();
    if (!url) return;
    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedFormLink(true);
      window.setTimeout(() => setCopiedFormLink(false), 2000);
      pushToast('Google Form link copied', 'success', 'Paste it into Discord for RSVPs.');
    }
  };

  const handleSaveFormSettings = (
    googleFormUrl: string,
    syncUrl: string,
    syncFormNow: boolean
  ) => {
    setState((prev) => ({ ...prev, googleFormUrl, syncUrl }));
    if (!googleFormUrl && !syncUrl) {
      setSyncState({ status: 'idle', lastSyncedAt: null, errorMessage: null });
      pushToast('Google Form links cleared', 'info');
      return;
    }
    if (syncFormNow && syncUrl) {
      if (!extractGoogleSheetCsvUrl(syncUrl)) {
        void triggerFormSync(
          syncUrl,
          state.games.map((g) => g.name)
        );
      }
      void handleSyncResponses(syncUrl, false);
    } else {
      pushToast('Google Form linked ✓', 'success');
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

    if (state.syncUrl.trim() && !extractGoogleSheetCsvUrl(state.syncUrl)) {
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

    if (state.syncUrl.trim() && !extractGoogleSheetCsvUrl(state.syncUrl)) {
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
    preferredDate: string;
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
                preferredDate: data.preferredDate,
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
        preferredDate: data.preferredDate,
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

  const hasLinkedForm =
    state.googleFormUrl.trim().length > 0 || state.syncUrl.trim().length > 0;

  return (
    <div className="min-h-screen bg-zinc-950 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.11),_transparent_55%)] text-zinc-100">
      <HeaderBar
        eventTitle={state.eventTitle}
        eventDateTime={state.eventDateTime}
        hasLinkedForm={hasLinkedForm}
        onUpdateTitle={(eventTitle) => setState((prev) => ({ ...prev, eventTitle }))}
        onUpdateDateTime={(eventDateTime) =>
          setState((prev) => ({ ...prev, eventDateTime }))
        }
        onOpenFormSettings={() => setSyncModalOpen(true)}
        onCopySummary={handleCopySummary}
        onOpenResetModal={() => setResetModalOpen(true)}
        justCopied={justCopied}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Linked Google Form Quick Bar */}
        {state.googleFormUrl.trim() ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-zinc-900/75 border border-emerald-500/20 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                <Link2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-emerald-300">
                  Linked Google Form
                </p>
                <p className="font-mono text-xs text-zinc-300 truncate">
                  {state.googleFormUrl}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFormLink}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-800 border border-white/[0.1] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedFormLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={state.googleFormUrl.trim()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/35 px-3.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/30 hover:text-white transition-colors whitespace-nowrap"
              >
                <span>Open Form</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>

              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex h-9 items-center rounded-lg px-2.5 text-xs font-medium text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Edit
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-zinc-900/70 border border-white/[0.08] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3 min-w-0">
              <Link2 className="h-4 w-4 text-indigo-400 shrink-0" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-zinc-300">
                Have an existing Google Form? Paste its link to keep it handy and include it in your
                Discord summary.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-800 border border-white/[0.1] px-3.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 hover:text-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5 text-indigo-400" />
              <span>Link Existing Form</span>
            </button>
          </div>
        )}

        <OverviewStats participants={state.participants} games={state.games} />

        <ChosenSchedulesSection
          participants={state.participants}
          currentEventDateTime={state.eventDateTime}
          onSelectEventDateTime={(dateTimeLabel) => {
            setState((prev) => ({ ...prev, eventDateTime: dateTimeLabel }));
            pushToast('Event time updated', 'success', `Set to ${dateTimeLabel}.`);
          }}
        />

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
          hasLinkedForm={hasLinkedForm}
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
        googleFormUrl={state.googleFormUrl}
        syncUrl={state.syncUrl}
        lastSyncedAt={syncState.lastSyncedAt}
        syncingResponses={syncingResponses}
        onClose={() => setSyncModalOpen(false)}
        onSaveSettings={handleSaveFormSettings}
        onSyncResponses={handleSyncResponses}
      />

      <ResetConfirmModal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        onConfirmReset={handleConfirmReset}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
