import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { APPS_SCRIPT_SNIPPET, isValidHttpUrl } from '../utils/formSync';

interface SyncSettingsModalProps {
  isOpen: boolean;
  googleFormUrl: string;
  syncUrl: string;
  lastSyncedAt: string | null;
  syncingResponses: boolean;
  onClose: () => void;
  onSaveSettings: (
    googleFormUrl: string,
    syncUrl: string,
    syncFormNow: boolean
  ) => void;
  onSyncResponses: (
    syncUrlOverride?: string
  ) => Promise<{ ok: boolean; error?: string; count?: number }>;
}

export const SyncSettingsModal: React.FC<SyncSettingsModalProps> = ({
  isOpen,
  googleFormUrl,
  syncUrl,
  lastSyncedAt,
  syncingResponses,
  onClose,
  onSaveSettings,
  onSyncResponses,
}) => {
  const [formUrlDraft, setFormUrlDraft] = useState(googleFormUrl);
  const [syncUrlDraft, setSyncUrlDraft] = useState(syncUrl);
  const [error, setError] = useState<string | null>(null);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedFormLink, setCopiedFormLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormUrlDraft(googleFormUrl);
    setSyncUrlDraft(syncUrl);
    setError(null);
    setSyncSuccessMsg(null);
    setCopiedScript(false);
    setCopiedFormLink(false);
  }, [isOpen, googleFormUrl, syncUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validateAndSave = (syncNow: boolean) => {
    const trimmedForm = formUrlDraft.trim();
    const trimmedSync = syncUrlDraft.trim();

    if (trimmedForm && !isValidHttpUrl(trimmedForm)) {
      setError('Google Form link must be a valid URL starting with https://.');
      return;
    }
    if (trimmedSync && !isValidHttpUrl(trimmedSync)) {
      setError('Sync URL must start with https://.');
      return;
    }

    onSaveSettings(trimmedForm, trimmedSync, syncNow && Boolean(trimmedSync));
    onClose();
  };

  const handleSyncResponsesClick = async () => {
    const trimmedForm = formUrlDraft.trim();
    const trimmedSync = syncUrlDraft.trim();

    if (trimmedForm && !isValidHttpUrl(trimmedForm)) {
      setError('Google Form link must be a valid URL starting with https://.');
      return;
    }
    if (!isValidHttpUrl(trimmedSync)) {
      setError(
        'Paste your Google Apps Script Web App (/exec) URL or a shared Google Sheet link below to import responses.'
      );
      return;
    }
    setError(null);
    setSyncSuccessMsg(null);
    onSaveSettings(trimmedForm, trimmedSync, false);
    const result = await onSyncResponses(trimmedSync);
    if (!result.ok) {
      setError(result.error ?? 'Response sync failed.');
      setShowScript(true);
    } else {
      const count = result.count ?? 0;
      setSyncSuccessMsg(
        count === 0
          ? 'Connected! Your Form/Sheet currently has 0 submitted responses.'
          : `Synced ${count} ${count === 1 ? 'response' : 'responses'} successfully.`
      );
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyFormLink = async () => {
    const trimmed = formUrlDraft.trim();
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedFormLink(true);
      setTimeout(() => setCopiedFormLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-form-modal-title"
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
                id="link-form-modal-title"
                className="font-display text-lg font-bold text-zinc-50"
              >
                Link Google Form
              </h3>
              <p className="text-xs text-zinc-400">
                Paste your existing Google Form link — no Google sign-in required.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Form settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            validateAndSave(false);
          }}
          className="mt-5 space-y-5"
          noValidate
        >
          {/* 1. Direct Existing Google Form Link */}
          <div>
            <label
              htmlFor="google-form-link-input"
              className="block text-xs font-medium text-zinc-200"
            >
              Google Form URL
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="google-form-link-input"
                type="url"
                value={formUrlDraft}
                onChange={(e) => {
                  setFormUrlDraft(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="https://docs.google.com/forms/d/e/.../viewform or https://forms.gle/..."
                autoFocus
                className="h-10 flex-1 rounded-lg bg-zinc-950 border border-white/[0.1] px-3.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {formUrlDraft.trim() && isValidHttpUrl(formUrlDraft) && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyFormLink}
                    title="Copy Google Form link"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800 border border-white/[0.1] text-zinc-300 hover:bg-zinc-700 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedFormLink ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  <a
                    href={formUrlDraft.trim()}
                    target="_blank"
                    rel="noreferrer"
                    title="Open Google Form in new tab"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800 border border-white/[0.1] text-zinc-300 hover:bg-zinc-700 hover:text-white shrink-0"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </>
              )}
            </div>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              Links your existing Google Form directly to the dashboard bar and automatically
              includes it when you click <strong className="text-zinc-200 font-medium">Copy Discord Summary</strong>.
            </p>
          </div>

          {/* 2. Optional Apps Script / Sheet Sync URL */}
          <div className="border-t border-white/[0.08] pt-4 space-y-3">
            <div>
              <label
                htmlFor="apps-script-url-input"
                className="block text-xs font-medium text-zinc-200"
              >
                Apps Script Web App URL or Google Sheet Link{' '}
                <span className="text-zinc-500 font-normal">(for syncing responses)</span>
              </label>
              <input
                id="apps-script-url-input"
                type="url"
                value={syncUrlDraft}
                onChange={(e) => {
                  setSyncUrlDraft(e.target.value);
                  if (error) setError(null);
                  if (syncSuccessMsg) setSyncSuccessMsg(null);
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec  or  Google Sheet URL"
                className="mt-1.5 h-10 w-full rounded-lg bg-zinc-950 border border-white/[0.1] px-3.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                Paste an <strong className="text-zinc-200 font-medium">Apps Script Web App (<code className="font-mono text-indigo-300">/exec</code>)</strong> URL
                to push games &amp; pull responses directly from your Form (no Sheet ID needed), or paste a{' '}
                <strong className="text-zinc-200 font-medium">Google Sheet link</strong> (shared as &ldquo;Anyone with the link&rdquo;) to pull responses directly.
              </p>
              {lastSyncedAt && (
                <p className="mt-1.5 text-xs text-emerald-400 font-mono tabular-nums">
                  Last synced: {lastSyncedAt}
                </p>
              )}
            </div>

            {syncUrlDraft.trim().length > 0 && (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-zinc-950/75 border border-white/[0.08] px-4 py-3">
                <div>
                  <p className="text-xs font-medium text-zinc-200">
                    Import Form Responses Now
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Pulls RSVPs, games, dates, and times into your dashboard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncResponsesClick}
                  disabled={syncingResponses}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-violet-500/20 border border-violet-400/35 px-3.5 text-xs font-medium text-violet-200 hover:bg-violet-500/30 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {syncingResponses ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  ) : (
                    <Download className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{syncingResponses ? 'Syncing…' : 'Sync Responses'}</span>
                </button>
              </div>
            )}

            {syncSuccessMsg && (
              <div
                className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-300"
                role="status"
              >
                {syncSuccessMsg}
              </div>
            )}

            {error && (
              <div
                className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-3 text-xs text-rose-200 space-y-2"
                role="alert"
              >
                <p className="leading-relaxed">{error}</p>
                {syncUrlDraft.trim() && isValidHttpUrl(syncUrlDraft) && (
                  <a
                    href={syncUrlDraft.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-rose-300 underline underline-offset-2 hover:text-white"
                  >
                    <span>Test this URL in a new tab</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            {/* Collapsible Apps Script Example */}
            <div>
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
                  {showScript ? 'Hide' : 'Show'} Apps Script template (works directly with your Form)
                </span>
              </button>

              {showScript && (
                <div className="mt-2.5 rounded-xl bg-zinc-950 border border-white/[0.08] p-3.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    <span className="text-xs text-zinc-400">
                      Deploy → Manage deployments → Edit → New version (Access: Anyone)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySnippet}
                      className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer shrink-0"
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
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.08]">
            <div>
              {(googleFormUrl || syncUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    setFormUrlDraft('');
                    setSyncUrlDraft('');
                    onSaveSettings('', '', false);
                    onClose();
                  }}
                  className="text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  Clear Links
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
              {syncUrlDraft.trim() ? (
                <button
                  type="button"
                  onClick={() => validateAndSave(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-500 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Save &amp; Sync</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors cursor-pointer"
                >
                  Save Form Link
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
