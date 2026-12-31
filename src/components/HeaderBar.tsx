import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Gamepad2,
  Link2,
  Pencil,
  RotateCcw,
} from 'lucide-react';

interface HeaderBarProps {
  eventTitle: string;
  eventDateTime: string;
  hasLinkedForm: boolean;
  onUpdateTitle: (title: string) => void;
  onUpdateDateTime: (dateTime: string) => void;
  onOpenFormSettings: () => void;
  onCopySummary: () => void;
  onOpenResetModal: () => void;
  justCopied: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  eventTitle,
  eventDateTime,
  hasLinkedForm,
  onUpdateTitle,
  onUpdateDateTime,
  onOpenFormSettings,
  onCopySummary,
  onOpenResetModal,
  justCopied,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(eventTitle);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [editingDate, setEditingDate] = useState(false);
  const [dateDraft, setDateDraft] = useState(eventDateTime);
  const dateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitleDraft(eventTitle);
  }, [eventTitle]);

  useEffect(() => {
    setDateDraft(eventDateTime);
  }, [eventDateTime]);

  useEffect(() => {
    if (editingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (editingDate && dateInputRef.current) {
      dateInputRef.current.focus();
      dateInputRef.current.select();
    }
  }, [editingDate]);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed) {
      onUpdateTitle(trimmed);
    } else {
      setTitleDraft(eventTitle);
    }
    setEditingTitle(false);
  };

  const commitDate = () => {
    const trimmed = dateDraft.trim();
    if (trimmed) {
      onUpdateDateTime(trimmed);
    } else {
      setDateDraft(eventDateTime);
    }
    setEditingDate(false);
  };

  return (
    <header className="md:sticky md:top-0 z-30 border-b border-white/[0.08] bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Event Identity: Editable Title + Editable Date/Time Pill */}
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 border border-indigo-400/25 text-indigo-300"
                aria-hidden="true"
              >
                <Gamepad2 className="h-5 w-5" />
              </div>

              {editingTitle ? (
                <input
                  ref={titleInputRef}
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={commitTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitTitle();
                    if (e.key === 'Escape') {
                      setTitleDraft(eventTitle);
                      setEditingTitle(false);
                    }
                  }}
                  aria-label="Edit event title"
                  maxLength={60}
                  className="min-w-[180px] max-w-xs sm:max-w-sm rounded-lg bg-zinc-900 border border-indigo-500/60 px-2.5 py-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  title="Click to edit event title"
                  className="group inline-flex items-center gap-2 rounded-lg px-1.5 py-1 -ml-1.5 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 min-w-0 cursor-pointer"
                >
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-50 truncate">
                    {eventTitle}
                  </h1>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-zinc-500 opacity-70 transition-opacity group-hover:opacity-100 group-hover:text-indigo-300" />
                </button>
              )}
            </div>

            {/* Inline Editable Date/Time Pill */}
            {editingDate ? (
              <input
                ref={dateInputRef}
                type="text"
                value={dateDraft}
                onChange={(e) => setDateDraft(e.target.value)}
                onBlur={commitDate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitDate();
                  if (e.key === 'Escape') {
                    setDateDraft(eventDateTime);
                    setEditingDate(false);
                  }
                }}
                aria-label="Edit event date and time"
                maxLength={50}
                className="w-56 rounded-full bg-zinc-900 border border-indigo-500/60 px-3.5 py-1.5 text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingDate(true)}
                title="Click to edit date and time"
                className="group inline-flex items-center gap-1.5 rounded-full bg-zinc-900/90 border border-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-indigo-400/40 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span>{eventDateTime}</span>
                <Pencil className="h-3 w-3 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenFormSettings}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 border border-white/[0.1] px-3.5 text-xs sm:text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800 hover:border-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Link2 className="h-4 w-4 text-indigo-400 shrink-0" />
              <span>{hasLinkedForm ? 'Google Form' : 'Link Google Form'}</span>
              {hasLinkedForm && (
                <Check
                  className="h-3.5 w-3.5 text-emerald-400 shrink-0"
                  aria-label="Google Form linked"
                />
              )}
            </button>

            <button
              type="button"
              onClick={onCopySummary}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-xs sm:text-sm font-medium text-white shadow-sm shadow-indigo-950/50 transition-colors hover:bg-indigo-500 active:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {justCopied ? (
                <>
                  <Check className="h-4 w-4 shrink-0" />
                  <span>Copied Summary</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" />
                  <span>Copy Discord Summary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenResetModal}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 border border-white/[0.1] px-3.5 text-xs sm:text-sm font-medium text-zinc-300 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Reset Session</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
