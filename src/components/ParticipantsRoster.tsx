import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { Participant, RsvpStatus } from '../types';
import { formatParticipantDateTime } from '../utils/scheduleStats';

type FilterTab = 'all' | RsvpStatus;

interface ParticipantsRosterProps {
  participants: Participant[];
  syncingResponses: boolean;
  hasLinkedForm: boolean;
  onToggleStatus: (id: string) => void;
  onAddClick: () => void;
  onEditClick: (participant: Participant) => void;
  onDeleteClick: (id: string) => void;
  onSyncResponses: () => void;
}

function getInitials(username: string): string {
  const cleaned = username.replace(/^@/, '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export const ParticipantsRoster: React.FC<ParticipantsRosterProps> = ({
  participants,
  syncingResponses,
  hasLinkedForm,
  onToggleStatus,
  onAddClick,
  onEditClick,
  onDeleteClick,
  onSyncResponses,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');

  const counts = useMemo(() => {
    let attending = 0;
    let interested = 0;
    for (const p of participants) {
      if (p.status === 'attending') attending += 1;
      else interested += 1;
    }
    return { all: participants.length, attending, interested };
  }, [participants]);

  const filteredParticipants = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!query) return true;
      const inUsername = p.username.toLowerCase().includes(query);
      const inGames = p.games.some((g) => g.toLowerCase().includes(query));
      const inNotes = p.notes.toLowerCase().includes(query);
      const scheduleLabel =
        formatParticipantDateTime(p.preferredDate, p.preferredTime, p.preferredDay) ?? '';
      const inSchedule = scheduleLabel.toLowerCase().includes(query);
      return inUsername || inGames || inNotes || inSchedule;
    });
  }, [participants, searchQuery, statusFilter]);

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <section
      aria-labelledby="roster-section-heading"
      className="rounded-2xl bg-zinc-900/70 border border-white/[0.08] p-5 sm:p-6 backdrop-blur-sm"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="roster-section-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-50"
          >
            Participants Roster
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
            Click any status pill to toggle between Attending and Interested.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSyncResponses}
            disabled={syncingResponses}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-800/90 border border-white/[0.1] px-3.5 text-xs sm:text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 hover:border-indigo-400/40 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {syncingResponses ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400 shrink-0" />
            ) : (
              <Download className="h-4 w-4 text-indigo-400 shrink-0" />
            )}
            <span>
              {syncingResponses
                ? 'Syncing…'
                : hasLinkedForm
                ? 'Sync Responses'
                : 'Sync Responses'}
            </span>
          </button>

          <button
            type="button"
            onClick={onAddClick}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-indigo-500 active:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>Add Participant</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filter Controls */}
      <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by username, game, or date/time..."
            aria-label="Search participants by username, game, or date and time"
            className="h-10 w-full rounded-lg bg-zinc-950/80 border border-white/[0.1] pl-10 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter participants by RSVP status"
          className="inline-flex items-center gap-1 rounded-lg bg-zinc-950/90 border border-white/[0.08] p-1 self-start md:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'attending', label: 'Attending', count: counts.attending },
              { id: 'interested', label: 'Interested', count: counts.interested },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            const activeColor =
              tab.id === 'attending'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                : tab.id === 'interested'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                : 'bg-zinc-800 text-zinc-100 border border-white/[0.1]';

            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 ${
                  active
                    ? activeColor
                    : 'border border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Roster Body */}
      <div className="mt-5">
        {participants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">No responses synced yet</p>
            <p className="mt-1 text-xs text-zinc-500">
              Pull submissions directly from your Google Form&apos;s response Sheet to populate the
              roster and chosen dates &amp; times.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onSyncResponses}
                disabled={syncingResponses}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {syncingResponses ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{syncingResponses ? 'Syncing…' : 'Sync Responses'}</span>
              </button>
              <button
                type="button"
                onClick={onAddClick}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-800 border border-white/[0.1] px-4 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Manually</span>
              </button>
            </div>
          </div>
        ) : filteredParticipants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 px-6 py-10 text-center">
            <p className="text-sm font-medium text-zinc-300">
              No participants match your current filter
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                className="mt-3 inline-flex h-8 items-center rounded-lg bg-zinc-800 border border-white/[0.1] px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Clear search and filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto border-t border-white/[0.08]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-zinc-400">
                    <th className="py-3 pr-4 font-medium">Discord Username</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Preferred Date &amp; Time</th>
                    <th className="py-3 px-4 font-medium">Chosen / Suggested Games</th>
                    <th className="py-3 px-4 font-medium">Notes</th>
                    <th className="py-3 pl-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredParticipants.map((participant) => {
                    const isAttending = participant.status === 'attending';
                    const scheduleText = formatParticipantDateTime(
                      participant.preferredDate,
                      participant.preferredTime,
                      participant.preferredDay
                    );

                    return (
                      <tr
                        key={participant.id}
                        className="group transition-colors hover:bg-white/[0.025]"
                      >
                        <td className="py-3.5 pr-4 align-middle whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold font-mono ${
                                isAttending
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                              }`}
                              aria-hidden="true"
                            >
                              {getInitials(participant.username)}
                            </span>
                            <span className="font-medium text-zinc-100">
                              {participant.username}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onToggleStatus(participant.id)}
                            title="Click to toggle RSVP status"
                            aria-label={`${participant.username} is ${participant.status}. Click to toggle status.`}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                              isAttending
                                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                            }`}
                          >
                            {isAttending ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{isAttending ? 'Attending' : 'Interested'}</span>
                          </button>
                        </td>

                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          {scheduleText ? (
                            <span className="font-mono text-xs text-zinc-300 tabular-nums">
                              {scheduleText}
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-600">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-middle">
                          {participant.games.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {participant.games.map((game) => (
                                <span
                                  key={game}
                                  className="inline-flex items-center rounded-md bg-zinc-800/90 border border-white/[0.08] px-2 py-0.5 text-xs text-zinc-200 whitespace-nowrap"
                                >
                                  {game}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-500">No games picked</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-middle max-w-[220px]">
                          {participant.notes.trim() ? (
                            <p className="text-xs text-zinc-400 leading-relaxed">
                              {participant.notes}
                            </p>
                          ) : (
                            <span className="text-xs text-zinc-600">—</span>
                          )}
                        </td>

                        <td className="py-3.5 pl-4 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onEditClick(participant)}
                              aria-label={`Edit ${participant.username}`}
                              title="Edit participant"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteClick(participant.id)}
                              aria-label={`Delete ${participant.username}`}
                              title="Delete participant"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked List View */}
            <ul className="md:hidden divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {filteredParticipants.map((participant) => {
                const isAttending = participant.status === 'attending';
                const scheduleText = formatParticipantDateTime(
                  participant.preferredDate,
                  participant.preferredTime,
                  participant.preferredDay
                );

                return (
                  <li key={participant.id} className="py-4 first:pt-4 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold font-mono ${
                            isAttending
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                          }`}
                          aria-hidden="true"
                        >
                          {getInitials(participant.username)}
                        </span>
                        <div className="min-w-0">
                          <span className="block font-medium text-zinc-100 truncate">
                            {participant.username}
                          </span>
                          {scheduleText && (
                            <span className="block font-mono text-[11px] text-zinc-400 tabular-nums">
                              {scheduleText}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditClick(participant)}
                          aria-label={`Edit ${participant.username}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClick(participant.id)}
                          aria-label={`Delete ${participant.username}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(participant.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          isAttending
                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                            : 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                        }`}
                      >
                        {isAttending ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{isAttending ? 'Attending' : 'Interested'}</span>
                      </button>

                      {participant.games.map((game) => (
                        <span
                          key={game}
                          className="inline-flex items-center rounded-md bg-zinc-800/90 border border-white/[0.08] px-2 py-0.5 text-xs text-zinc-200"
                        >
                          {game}
                        </span>
                      ))}
                    </div>

                    {participant.notes.trim() && (
                      <p className="mt-2.5 text-xs text-zinc-400 leading-relaxed">
                        {participant.notes}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
};
