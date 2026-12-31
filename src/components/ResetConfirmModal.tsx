import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface ResetConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmReset: (options: {
    clearParticipants: boolean;
    resetVotes: boolean;
    clearGames: boolean;
  }) => void;
  onRestoreSampleData: () => void;
}

export const ResetConfirmModal: React.FC<ResetConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirmReset,
  onRestoreSampleData,
}) => {
  const [clearParticipants, setClearParticipants] = useState(true);
  const [resetVotes, setResetVotes] = useState(true);
  const [clearGames, setClearGames] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setClearParticipants(true);
    setResetVotes(true);
    setClearGames(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const nothingSelected = !clearParticipants && !resetVotes && !clearGames;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/[0.1] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-400">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3
                id="reset-modal-title"
                className="font-display text-lg font-bold text-zinc-50"
              >
                Reset Session
              </h3>
              <p className="text-xs text-zinc-400">
                Prepare a clean slate for your next game night.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reset confirmation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-2.5">
          <label className="flex items-start gap-3 rounded-lg bg-zinc-950/70 border border-white/[0.08] px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={clearParticipants}
              onChange={(e) => setClearParticipants(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-indigo-500"
            />
            <div>
              <span className="block text-sm font-medium text-zinc-200">
                Clear participants roster
              </span>
              <span className="block text-xs text-zinc-500">
                Removes all Attending and Interested RSVPs.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-lg bg-zinc-950/70 border border-white/[0.08] px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={resetVotes}
              disabled={clearGames}
              onChange={(e) => setResetVotes(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-indigo-500 disabled:opacity-50"
            />
            <div>
              <span className="block text-sm font-medium text-zinc-200">
                Reset poll votes to 0
              </span>
              <span className="block text-xs text-zinc-500">
                Keeps your game lineup intact while zeroing out all counts.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-lg bg-zinc-950/70 border border-white/[0.08] px-3.5 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={clearGames}
              onChange={(e) => {
                setClearGames(e.target.checked);
                if (e.target.checked) setResetVotes(true);
              }}
              className="mt-0.5 h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-indigo-500"
            />
            <div>
              <span className="block text-sm font-medium text-zinc-200">
                Remove all poll games
              </span>
              <span className="block text-xs text-zinc-500">
                Empties the game poll completely for a brand-new list.
              </span>
            </div>
          </label>
        </div>

        <p className="mt-4 text-xs text-zinc-500">
          Your saved Google Form Sync URL will stay configured.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              onRestoreSampleData();
              onClose();
            }}
            className="text-xs font-medium text-zinc-400 hover:text-indigo-300 transition-colors cursor-pointer"
          >
            Load sample data
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-zinc-800 border border-white/[0.08] px-4 text-sm font-medium text-zinc-300 hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={nothingSelected}
              onClick={() => {
                onConfirmReset({ clearParticipants, resetVotes, clearGames });
                onClose();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
