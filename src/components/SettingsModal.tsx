import React, { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Brain,
  Globe,
  Terminal,
  RotateCcw,
  Search,
  ShieldCheck,
  Server,
  CheckCircle2,
  AlertCircle,
  Lock
} from 'lucide-react';
import { UserSettings, DEFAULT_USER_SETTINGS, getSystemTheme } from '../types/chat';
import {
  getStoredApiBaseUrl,
  getEnvApiBaseUrl,
  setApiBaseUrl,
  testBackendConnection,
  isStaticOnlyHost
} from '../utils/api';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  enforceFreeModelsOnly?: boolean;
  onSaveSettings: (settings: UserSettings) => void;
  onBackendUrlUpdated?: () => void;
  is3DView?: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  enforceFreeModelsOnly = false,
  onSaveSettings,
  onBackendUrlUpdated,
  is3DView = false
}) => {
  const [formData, setFormData] = useState<UserSettings>({ ...settings });
  const [backendUrl, setBackendUrl] = useState('');
  const [isTestingBackend, setIsTestingBackend] = useState(false);
  const [backendTestResult, setBackendTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...settings });
      setBackendUrl(getStoredApiBaseUrl());
      setBackendTestResult(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (backendUrl.trim() && isStaticOnlyHost(backendUrl.trim())) {
      setBackendTestResult({
        ok: false,
        message: 'GitHub Pages (*.github.io) only serves static files. Enter your Render/Express backend URL or leave empty.'
      });
      return;
    }
    const prevStored = getStoredApiBaseUrl();
    const nextStored = setApiBaseUrl(backendUrl);
    onSaveSettings(formData);
    if (prevStored !== nextStored) {
      onBackendUrlUpdated?.();
    }
    onClose();
  };

  const handleTestBackend = async () => {
    setIsTestingBackend(true);
    setBackendTestResult(null);
    const result = await testBackendConnection(backendUrl.trim() || undefined);
    setBackendTestResult(result);
    setIsTestingBackend(false);
  };

  const handleReset = () => {
    setFormData({
      ...DEFAULT_USER_SETTINGS,
      theme: getSystemTheme(),
      themePreferenceSet: false,
      threeDView: formData.threeDView
    });
    setBackendUrl('');
    setBackendTestResult(null);
  };

  const effectiveFreeOnly = enforceFreeModelsOnly || formData.freeModelsOnly;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Assistant Settings"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 ${
        is3DView ? '' : 'backdrop-blur-xs'
      }`}
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-5 sm:p-6 space-y-5 text-[var(--text)] max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Assistant Settings</h2>
              <p className="text-xs text-[var(--muted)]">Customize instructions, reasoning depth, and backend connection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* My Instructions */}
          <div className="space-y-1.5">
            <label
              htmlFor="camellia-my-instructions"
              className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5"
            >
              <Terminal className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>My instructions</span>
            </label>
            <textarea
              id="camellia-my-instructions"
              rows={3}
              value={formData.systemInstruction}
              onChange={(e) => setFormData({ ...formData, systemInstruction: e.target.value })}
              placeholder="e.g. Always keep examples concise in TypeScript and summarize key trade-offs first."
              className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl p-3 text-xs sm:text-sm text-[var(--text)] focus:outline-none focus:border-[var(--accent)] leading-relaxed"
            />
            <p className="text-[11px] text-[var(--muted)]">
              Applied alongside your selected Assistant Mode across all replies.
            </p>
          </div>

          {/* Reasoning Depth */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Reasoning Depth (Thinking Models)</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
              {(['low', 'medium', 'high'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFormData({ ...formData, thinkingLevel: lvl })}
                  className={`min-h-10 py-2 px-3 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer whitespace-nowrap ${
                    formData.thinkingLevel === lvl
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs border border-[var(--border)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {lvl === 'low' ? 'Low · Fast' : lvl === 'medium' ? 'Medium · Balanced' : 'High · Deep'}
                </button>
              ))}
            </div>
          </div>

          {/* Free Models Only Enforcement */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[var(--text)]">
                  Free Models Only (Server-Enforced)
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {enforceFreeModelsOnly
                    ? 'Locked on by the server administrator.'
                    : 'Restricts model selection and server routing to verified free-tier models.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={effectiveFreeOnly}
              disabled={enforceFreeModelsOnly}
              onClick={() => setFormData({ ...formData, freeModelsOnly: !formData.freeModelsOnly })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                enforceFreeModelsOnly ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
              } ${effectiveFreeOnly ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'}`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  effectiveFreeOnly ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Live Google Search Grounding Default */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
            <div className="flex items-start gap-2.5">
              <Search className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[var(--text)]">
                  Search the Web (Google Grounding)
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  Retrieve live web facts and clickable source chips on supported Gemini models.
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={formData.webSearchEnabled}
              onClick={() => setFormData({ ...formData, webSearchEnabled: !formData.webSearchEnabled })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                formData.webSearchEnabled ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  formData.webSearchEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Reply Language Option */}
          <div className="space-y-1.5">
            <label
              htmlFor="camellia-reply-language"
              className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Reply Language</span>
            </label>
            <select
              id="camellia-reply-language"
              value={formData.language}
              onChange={(e) => setFormData({ ...formData, language: e.target.value as UserSettings['language'] })}
              className="w-full min-h-10 bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs sm:text-sm text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="auto">Auto-detect (Match query language)</option>
              <option value="en">English</option>
              <option value="bn">Bengali / বাংলা</option>
            </select>
          </div>

          {/* Optional Express Backend URL for Static Hosting */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
            <label
              htmlFor="camellia-backend-url"
              className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5"
            >
              <Server className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Backend Server URL (Optional · Static Hosting)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="camellia-backend-url"
                type="url"
                value={backendUrl}
                onChange={(e) => {
                  setBackendUrl(e.target.value);
                  setBackendTestResult(null);
                }}
                placeholder={getEnvApiBaseUrl() || 'https://camellia-ai-backend.onrender.com'}
                className="flex-1 min-h-10 bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={handleTestBackend}
                disabled={isTestingBackend}
                className="min-h-10 px-3.5 py-2 rounded-xl bg-[var(--surface-elevated)] hover:opacity-90 border border-[var(--border)] text-xs font-medium text-[var(--text)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isTestingBackend ? 'Testing...' : 'Test'}
              </button>
            </div>
            <p className="text-[11px] text-[var(--muted)]">
              Leave empty when served directly by Node/Express. Only needed on static hosts like GitHub Pages.
            </p>
            {backendTestResult && (
              <div
                className={`mt-1.5 px-2.5 py-2 rounded-lg text-[11px] flex items-center gap-1.5 ${
                  backendTestResult.ok
                    ? 'bg-emerald-500/10 text-[var(--success)] border border-emerald-500/25'
                    : 'bg-rose-500/10 text-[var(--danger)] border border-rose-500/25'
                }`}
              >
                {backendTestResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{backendTestResult.message}</span>
              </div>
            )}
          </div>

          {/* Privacy Guarantee */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[11px] text-[var(--muted)]">
            <Lock className="w-3.5 h-3.5 text-[var(--accent)] mt-0.5 shrink-0" />
            <span>
              <strong>Privacy:</strong> Conversations stay inside your browser storage. The Camellia AI backend forwards prompts over TLS without logging message contents.
            </span>
          </div>

          {/* Buttons Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-10 flex items-center gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to default</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 px-4 py-2 rounded-xl text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-10 px-5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors shadow-xs cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
