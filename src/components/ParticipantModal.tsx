import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, Plus, X } from 'lucide-react';
import { Participant, PollGame, RsvpStatus } from '../types';
import {
  DAYS_OF_WEEK,
  normalizeDay,
  toTimeInputValue,
} from '../utils/scheduleStats';

interface ParticipantModalProps {
  isOpen: boolean;
  participant: Participant | null;
  pollGames: PollGame[];
  onClose: () => void;
  onSave: (data: {
    id?: string;
    username: string;
    status: RsvpStatus;
    games: string[];
    notes: string;
    preferredDay: string;
    preferredTime: string;
  }) => void;
}

export const ParticipantModal: React.FC<ParticipantModalProps> = ({
  isOpen,
  participant,
  pollGames,
  onClose,
  onSave,
}) => {
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<RsvpStatus>('attending');
  const [selectedGames, setSelectedGames] = useState<string[]>([]);
  const [customGame, setCustomGame] = useState('');
  const [preferredDay, setPreferredDay] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (participant) {
      setUsername(participant.username);
      setStatus(participant.status);
      setSelectedGames(participant.games);
      setPreferredDay(normalizeDay(participant.preferredDay) ?? '');
      setPreferredTime(toTimeInputValue(participant.preferredTime));
      setNotes(participant.notes);
    } else {
      setUsername('');
      setStatus('attending');
      setSelectedGames([]);
      setPreferredDay('');
      setPreferredTime('');
      setNotes('');
    }
    setCustomGame('');
    setError(null);
  }, [isOpen, participant]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const pollGameNames = pollGames.map((g) => g.name);
  const customOnlyGames = selectedGames.filter(
    (selected) => !pollGameNames.some((pg) => pg.toLowerCase() === selected.toLowerCase())
  );

  const toggleGame = (gameName: string) => {
    setSelectedGames((prev) => {
      const exists = prev.some((g) => g.toLowerCase() === gameName.toLowerCase());
      if (exists) {
        return prev.filter((g) => g.toLowerCase() !== gameName.toLowerCase());
      }
      return [...prev, gameName];
    });
  };

  const handleAddCustomGame = () => {
    const trimmed = customGame.trim();
    if (!trimmed) return;
    const alreadySelected = selectedGames.some(
      (g) => g.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadySelected) {
      const matchingPollGame = pollGameNames.find(
        (pg) => pg.toLowerCase() === trimmed.toLowerCase()
      );
      setSelectedGames((prev) => [...prev, matchingPollGame ?? trimmed]);
    }
    setCustomGame('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setError('Discord username is required.');
      return;
    }

    let finalGames = [...selectedGames];
    const pendingCustom = customGame.trim();
    if (
      pendingCustom &&
      !finalGames.some((g) => g.toLowerCase() === pendingCustom.toLowerCase())
    ) {
      finalGames.push(pendingCustom);
    }

    onSave({
      id: participant?.id,
      username: trimmedUser,
      status,
      games: finalGames,
      notes: notes.trim(),
      preferredDay: preferredDay.trim(),
      preferredTime: preferredTime.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="participant-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-zinc-900 border border-white/[0.1] p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h3
            id="participant-modal-title"
            className="font-display text-lg font-bold text-zinc-50"
          >
            {participant ? 'Edit Participant' : 'Add Participant'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Discord Username */}
          <div>
            <label
              htmlFor="participant-username"
              className="block text-xs font-medium text-zinc-300"
            >
              Discord Username
            </label>
            <input
              id="participant-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., alex_gg or @alex.plays"
              autoFocus
              maxLength={48}
              className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            {error && (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {error}
              </p>
            )}
          </div>

          {/* RSVP Status */}
          <div>
            <span className="block text-xs font-medium text-zinc-300">RSVP Status</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('attending')}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  status === 'attending'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-zinc-950 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Attending</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus('interested')}
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  status === 'interested'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-zinc-950 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Clock className="h-4 w-4 shrink-0" />
                <span>Interested</span>
              </button>
            </div>
          </div>

          {/* Preferred Day & Start Time */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="participant-preferred-day"
                className="block text-xs font-medium text-zinc-300"
              >
                Preferred Day <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <select
                id="participant-preferred-day"
                value={preferredDay}
                onChange={(e) => setPreferredDay(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3 text-sm text-zinc-100 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              >
                <option value="">No preference</option>
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="participant-preferred-time"
                className="block text-xs font-medium text-zinc-300"
              >
                Preferred Time <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <input
                id="participant-preferred-time"
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3 text-sm font-mono text-zinc-100 tabular-nums focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {/* Quick-Pick Game Chips from Poll + Custom Game */}
          <div>
            <span className="block text-xs font-medium text-zinc-300">
              Chosen / Suggested Games
            </span>
            {pollGameNames.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {pollGameNames.map((name) => {
                  const isSelected = selectedGames.some(
                    (g) => g.toLowerCase() === name.toLowerCase()
                  );
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => toggleGame(name)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                          : 'bg-zinc-950 border-white/[0.1] text-zinc-400 hover:border-white/[0.2] hover:text-zinc-200'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 shrink-0" />}
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Custom selected games not in poll */}
            {customOnlyGames.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {customOnlyGames.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 border border-violet-400/40 pl-3 pr-1.5 py-1 text-xs font-medium text-violet-200"
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      onClick={() => toggleGame(name)}
                      aria-label={`Remove ${name}`}
                      className="rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Custom game input */}
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customGame}
                onChange={(e) => setCustomGame(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomGame();
                  }
                }}
                placeholder="Type a custom game and click Add..."
                aria-label="Add custom game"
                maxLength={60}
                className="h-9 flex-1 rounded-lg bg-zinc-950 border border-white/[0.1] px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <button
                type="button"
                onClick={handleAddCustomGame}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-zinc-800 border border-white/[0.1] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label
              htmlFor="participant-notes"
              className="block text-xs font-medium text-zinc-300"
            >
              Notes <span className="text-zinc-500 font-normal">(optional)</span>
            </label>
            <input
              id="participant-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Platform, voice chat, or arrival timing (e.g., PC · Joining at 8:30)"
              maxLength={120}
              className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-zinc-800 border border-white/[0.08] px-4 text-sm font-medium text-zinc-300 hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors cursor-pointer"
            >
              {participant ? 'Save Changes' : 'Add Participant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
