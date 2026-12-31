import React from 'react';
import { CalendarCheck2, CalendarClock, Check, Users } from 'lucide-react';
import { Participant } from '../types';
import { computeChosenSchedules } from '../utils/scheduleStats';

interface ChosenSchedulesSectionProps {
  participants: Participant[];
  currentEventDateTime: string;
  onSelectEventDateTime: (dateTimeLabel: string) => void;
}

export const ChosenSchedulesSection: React.FC<ChosenSchedulesSectionProps> = ({
  participants,
  currentEventDateTime,
  onSelectEventDateTime,
}) => {
  const {
    slots,
    topSlots,
    unanimousSlot,
    totalRespondentsWithSchedule,
  } = computeChosenSchedules(participants);

  const topCount = topSlots.length > 0 ? topSlots[0].count : 0;

  return (
    <section
      id="chosen-schedules"
      aria-labelledby="chosen-schedules-heading"
      className="rounded-2xl bg-zinc-900/70 border border-white/[0.08] p-5 sm:p-6 backdrop-blur-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="chosen-schedules-heading"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-50"
          >
            Chosen Dates &amp; Times
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400 tabular-nums">
            {totalRespondentsWithSchedule === 0 ? (
              'Every date and time submitted by participants will appear here.'
            ) : (
              <>
                <span>
                  {slots.length} {slots.length === 1 ? 'time slot' : 'time slots'} chosen
                </span>
                <span className="mx-1.5 text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span>
                  {totalRespondentsWithSchedule}{' '}
                  {totalRespondentsWithSchedule === 1 ? 'participant' : 'participants'} submitted
                  availability
                </span>
              </>
            )}
          </p>
        </div>

        {unanimousSlot && (
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-1.5 text-xs font-medium text-emerald-300 self-start sm:self-auto whitespace-nowrap">
            <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
            <span>Everyone picked the same date &amp; time</span>
          </div>
        )}
      </div>

      {slots.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 px-6 py-8 text-center">
          <CalendarClock className="mx-auto h-6 w-6 text-zinc-500" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-zinc-300">
            No dates or times submitted yet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Sync responses from your Google Form or add preferred dates &amp; times in the
            Participants Roster below.
          </p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {slots.map((slot) => {
            const shareRatio =
              totalRespondentsWithSchedule > 0
                ? slot.count / totalRespondentsWithSchedule
                : 0;
            const isTop = slot.count === topCount && topCount > 1;
            const isCurrentEventTime =
              currentEventDateTime.trim().toLowerCase() ===
              slot.fullLabel.trim().toLowerCase();

            return (
              <li key={slot.key} className="py-3.5 first:pt-4 last:pb-1">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
                        <span className="font-mono text-sm sm:text-base font-semibold text-zinc-50 tabular-nums">
                          {slot.fullLabel}
                        </span>
                        {slot.isUnanimous ? (
                          <span className="text-xs font-medium text-emerald-400">
                            Everyone picked this
                          </span>
                        ) : isTop ? (
                          <span className="text-xs font-medium text-violet-300">
                            Most picked
                          </span>
                        ) : null}
                      </div>

                      <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                        {slot.count} / {totalRespondentsWithSchedule}{' '}
                        {slot.count === 1 ? 'person' : 'people'}
                      </span>
                    </div>

                    {/* Overlap bar */}
                    <div
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/90"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out ${
                          slot.isUnanimous
                            ? 'bg-emerald-400'
                            : isTop
                            ? 'bg-gradient-to-r from-violet-500 to-indigo-400'
                            : 'bg-zinc-500/75'
                        }`}
                        style={{ transform: `scaleX(${shareRatio})` }}
                      />
                    </div>

                    {/* List of participants who chose this date & time */}
                    <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
                      <Users className="h-3.5 w-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {slot.participants.map((p) => p.username).join(', ')}
                      </span>
                    </div>
                  </div>

                  {/* Quick button to apply chosen date & time to the Event Header */}
                  <div className="sm:pl-4 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectEventDateTime(slot.fullLabel)}
                      disabled={isCurrentEventTime}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isCurrentEventTime
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 cursor-default'
                          : 'bg-zinc-800/90 border-white/[0.1] text-zinc-200 hover:bg-zinc-800 hover:border-violet-400/40 hover:text-white'
                      }`}
                    >
                      {isCurrentEventTime && <Check className="h-3.5 w-3.5 shrink-0" />}
                      <span>{isCurrentEventTime ? 'Active Event Time' : 'Use as Event Time'}</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
