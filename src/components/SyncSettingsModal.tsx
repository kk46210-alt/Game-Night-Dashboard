import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Link2,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { APPS_SCRIPT_SNIPPET, isValidWebAppUrl } from '../utils/formSync';

interface SyncSettingsModalProps {
  isOpen: boolean;
  syncUrl: string;
  lastSyncedAt: string | null;
  syncingResponses: boolean;
  onClose: () => void;
  onSaveUrl: (url: string, syncImmediately: boolean) => void;
  onSyncResponses: (urlOverride?: string) => Promise<void>;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  syncUrl,
  lastSyncedAt,
  syncingResponses,
  onClose,
  onSaveUrl,
  onSyncResponses,
}) => {
  const [urlDraft, setUrlDraft] = useState(syncUrl);
  const [error, setError] = useState<string | null>(null);
  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setUrlDraft(syncUrl);
    setError(null);
    setCopiedScript(false);
  }, [isOpen, syncUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validateAndSave = (syncImmediately: boolean) => {
    const trimmed = urlDraft.trim();
    if (trimmed.length > 0 && !isValidWebAppUrl(trimmed)) {
      setError('Enter a valid URL starting with https:// (e.g., your Apps Script Web App URL).');
      return;
    }
    onSaveUrl(trimmed, syncImmediately && trimmed.length > 0);
    onClose();
  };

  const handleSyncResponsesClick = async () => {
    const trimmed = urlDraft.trim();
    if (!isValidWebAppUrl(trimmed)) {
      setError('Enter a valid Apps Script Web App URL before syncing responses.');
      return;
    }
    if (trimmed !== syncUrl.trim()) {
      onSaveUrl(trimmed, false);
    }
    await onSyncResponses(trimmed);
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-settings-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-zinc-900 border border-white/[0.1] p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 border border-indigo-400/25 text-indigo-300">
              <Link2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3
                id="sync-settings-title"
                className="font-display text-lg font-bold text-zinc-50"
              >
                Google Form & Sheet Sync
              </h3>
              <p className="text-xs text-zinc-400">
                Push poll games to your Form and pull RSVP responses from your Sheet.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            validateAndSave(true);
          }}
          className="mt-5 space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="apps-script-url"
              className="block text-xs font-medium text-zinc-300"
            >
              Google Apps Script Web App URL
            </label>
            <input
              id="apps-script-url"
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            {error ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {error}
              </p>
            ) : (
              <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                <strong className="text-zinc-200 font-medium">Poll Sync (POST):</strong> Adding or
                removing games sends{' '}
                <code className="font-mono text-indigo-300">{`{ "games": [...] }`}</code> to update
                your Google Form.{' '}
                <strong className="text-zinc-200 font-medium">Responses Sync (GET):</strong> Fetches
                Sheet rows and automatically reads{' '}
                <code className="font-mono text-violet-300">Preferred Day</code> and{' '}
                <code className="font-mono text-violet-300">Preferred Start Time</code> columns.
              </p>
            )}
            {lastSyncedAt && (
              <p className="mt-1.5 text-xs text-emerald-400 font-mono tabular-nums">
                Last form sync: {lastSyncedAt}
              </p>
            )}
          </div>

          {/* Fetch Responses Action Strip */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-zinc-950/75 border border-white/[0.08] px-4 py-3">
            <div>
              <p className="text-xs font-medium text-zinc-200">
                Import Google Sheet Responses
              </p>
              <p className="text-[11px] text-zinc-400">
                Fetches RSVPs, games, preferred days, and start times via GET.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncResponsesClick}
              disabled={!urlDraft.trim() || syncingResponses}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-violet-500/20 border border-violet-400/35 px-3.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-500/30 hover:text-white disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              {syncingResponses ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{syncingResponses ? 'Syncing…' : 'Sync Responses'}</span>
            </button>
          </div>

          {/* Collapsible Apps Script Example */}
          <div className="border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={() => setShowScript((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors cursor-pointer"
            >
              {showScript ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              <span>
                {showScript ? 'Hide' : 'Show'} sample Google Apps Script (POST + GET)
              </span>
            </button>

            {showScript && (
              <div className="mt-2.5 rounded-xl bg-zinc-950 border border-white/[0.08] p-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                  <span className="text-xs text-zinc-400">
                    Deploy as Web App (Execute as: Me · Access: Anyone)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Script</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-2.5 overflow-x-auto font-mono text-[11px] leading-relaxed text-zinc-300">
                  {APPS_SCRIPT_SNIPPET}
                </pre>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
            <div>
              {syncUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlDraft('');
                    onSaveUrl('', false);
                    onClose();
                  }}
                  className="text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  Disconnect URL
                </button>
              )}
            </div>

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
                onClick={() => validateAndSave(false)}
                className="inline-flex h-10 items-center rounded-lg bg-zinc-800 border border-white/[0.12] px-4 text-sm font-medium text-zinc-100 hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Save Only
              </button>
              <button
                type="submit"
                disabled={!urlDraft.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Save & Sync Form</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
