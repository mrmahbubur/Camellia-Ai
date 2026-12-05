import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Ban,
  SlidersHorizontal,
  DollarSign,
  KeyRound,
  Cpu
} from 'lucide-react';
import {
  AdminCatalogueEntry,
  AdminCatalogueStore,
  ModelProvider,
  ModelReviewStatus
} from '../types/chat';
import { getApiUrl, isJsonResponse } from '../utils/api';

interface AdminModelsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogueUpdated: () => void;
  authToken?: string | null;
  is3DView?: boolean;
}

type ProviderKeyMap = Record<ModelProvider, boolean>;

export const AdminModelsModal: React.FC<AdminModelsModalProps> = ({
  isOpen,
  onClose,
  onCatalogueUpdated,
  authToken,
  is3DView = false
}) => {
  const [catalogue, setCatalogue] = useState<AdminCatalogueStore | null>(null);
  const [providers, setProviders] = useState<ProviderKeyMap>({
    gemini: false,
    anthropic: false,
    openrouter: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [busyModelId, setBusyModelId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ModelReviewStatus>('all');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [refreshNotes, setRefreshNotes] = useState<string[]>([]);

  // Settings form state
  const [defaultModelId, setDefaultModelId] = useState('');
  const [fallbackModelId, setFallbackModelId] = useState<string>('');
  const [enforceFreeModelsOnly, setEnforceFreeModelsOnly] = useState(false);
  const [maxOutputTokens, setMaxOutputTokens] = useState(8192);
  const [dailySpendCapUsd, setDailySpendCapUsd] = useState(5);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const syncSettingsFields = (store: AdminCatalogueStore) => {
    setDefaultModelId(store.defaultModelId);
    setFallbackModelId(store.fallbackModelId || '');
    setEnforceFreeModelsOnly(Boolean(store.enforceFreeModelsOnly));
    setMaxOutputTokens(store.maxOutputTokens);
    setDailySpendCapUsd(store.dailySpendCapUsd);
  };

  const getRequestHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = { 'X-Requested-With': 'CamelliaAI' };
      if (includeJson) headers['Content-Type'] = 'application/json';
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      return headers;
    },
    [authToken]
  );

  const fetchCatalogue = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiUrl('/api/admin/catalogue'), {
        headers: getRequestHeaders(),
        credentials: 'include',
      });
      if (!isJsonResponse(res)) {
        throw new Error('Admin catalogue endpoint requires the Express backend server.');
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load admin model catalogue.');
      }
      setCatalogue(data.catalogue);
      if (data.providers) setProviders(data.providers);
      syncSettingsFields(data.catalogue);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not load admin model catalogue.');
    } finally {
      setIsLoading(false);
    }
  }, [getRequestHeaders]);

  useEffect(() => {
    if (!isOpen) return;
    setRefreshNotes([]);
    setInfoMsg('');
    fetchCatalogue();
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, fetchCatalogue, onClose]);

  if (!isOpen) return null;

  const handleRefreshFromProviders = async () => {
    setIsRefreshing(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await fetch(getApiUrl('/api/admin/catalogue/refresh'), {
        method: 'POST',
        headers: getRequestHeaders(),
        credentials: 'include',
      });
      if (!isJsonResponse(res)) {
        throw new Error('Backend server is unavailable.');
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Catalogue refresh failed.');
      }
      setCatalogue(data.catalogue);
      if (data.providers) setProviders(data.providers);
      if (Array.isArray(data.notes)) setRefreshNotes(data.notes);
      syncSettingsFields(data.catalogue);
      setInfoMsg(
        data.discoveredCount > 0
          ? `Discovered ${data.discoveredCount} new model(s) marked as Needs review.`
          : 'Catalogue refreshed. No new models discovered.'
      );
      onCatalogueUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to refresh provider catalogues.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleUpdateModelStatus = async (modelId: string, status: ModelReviewStatus) => {
    setBusyModelId(modelId);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await fetch(
        getApiUrl(`/api/admin/catalogue/models/${encodeURIComponent(modelId)}`),
        {
          method: 'PATCH',
          headers: getRequestHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ status })
        }
      );
      if (!isJsonResponse(res)) {
        throw new Error('Backend server is unavailable.');
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update model status.');
      }
      setCatalogue(data.catalogue);
      syncSettingsFields(data.catalogue);
      setInfoMsg(`Updated "${modelId}" to ${status.replace('_', ' ')}.`);
      onCatalogueUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update model.');
    } finally {
      setBusyModelId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await fetch(getApiUrl('/api/admin/catalogue/settings'), {
        method: 'PATCH',
        headers: getRequestHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          defaultModelId,
          fallbackModelId: fallbackModelId || null,
          enforceFreeModelsOnly,
          maxOutputTokens: Number(maxOutputTokens),
          dailySpendCapUsd: Number(dailySpendCapUsd)
        })
      });
      if (!isJsonResponse(res)) {
        throw new Error('Backend server is unavailable.');
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save routing settings.');
      }
      setCatalogue(data.catalogue);
      syncSettingsFields(data.catalogue);
      setInfoMsg('Routing and spend governance settings saved dynamically.');
      onCatalogueUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const allModels = catalogue?.models || [];
  const approvedModels = allModels.filter((m) => m.status === 'approved');
  const approvedFreeModels = approvedModels.filter((m) => m.pricingTier === 'free');
  const statusCounts: Record<'all' | 'approved' | 'needs_review' | 'disabled', number> = {
    all: allModels.length,
    approved: approvedModels.length,
    needs_review: allModels.filter((m) => m.status === 'needs_review').length,
    disabled: allModels.filter((m) => m.status === 'disabled').length,
  };
  const filteredModels = allModels.filter((m: AdminCatalogueEntry) =>
    statusFilter === 'all' ? true : m.status === statusFilter
  );

  const getStatusClass = (status: ModelReviewStatus) => {
    switch (status) {
      case 'approved':
        return 'text-[var(--success)]';
      case 'needs_review':
        return 'text-amber-600 dark:text-amber-300';
      default:
        return 'text-[var(--danger)]';
    }
  };

  const getPricingText = (tier: AdminCatalogueEntry['pricingTier']) => {
    if (tier === 'free') return 'Free';
    if (tier === 'paid') return 'Paid';
    return 'Price not verified';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-models-modal-title"
      aria-describedby="admin-models-modal-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 ${
        is3DView ? '' : 'backdrop-blur-xs'
      }`}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl text-[var(--text)] overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3 bg-[var(--surface-elevated)]/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)] shrink-0">
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="admin-models-modal-title" className="font-semibold text-sm sm:text-base truncate">
                Model Catalogue Governance · Admin
              </h2>
              <p id="admin-models-modal-desc" className="text-[11px] text-[var(--muted)] leading-snug">
                Refresh providers, review models, enforce free-only mode, and set spend limits without redeploying
              </p>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close admin model catalogue"
            className="p-2 rounded-lg text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Provider Credential Status & Refresh Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
              <KeyRound className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span className="font-medium text-[var(--text)]">Server Keys:</span>
              {(['gemini', 'anthropic', 'openrouter'] as ModelProvider[]).map((prov, i) => (
                <React.Fragment key={prov}>
                  {i > 0 && <span aria-hidden="true">·</span>}
                  <span className="capitalize">
                    {prov}:{' '}
                    <span className={providers[prov] ? 'text-[var(--success)] font-medium' : 'text-[var(--muted)]'}>
                      {providers[prov] ? 'Configured' : 'Not set'}
                    </span>
                  </span>
                </React.Fragment>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRefreshFromProviders}
              disabled={isRefreshing || isLoading}
              aria-busy={isRefreshing}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh Catalogue'}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[var(--danger)] text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[var(--success)] text-xs flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div>{infoMsg}</div>
                {refreshNotes.length > 0 && (
                  <div className="text-[11px] opacity-85">{refreshNotes.join(' · ')}</div>
                )}
              </div>
            </div>
          )}

          {isLoading && !catalogue ? (
            <div role="status" aria-live="polite" className="py-10 text-center text-xs text-[var(--muted)]">
              Loading server model catalogue...
            </div>
          ) : catalogue ? (
            <>
              {/* Dynamic Routing & Spend Governance Settings */}
              <form
                onSubmit={handleSaveSettings}
                aria-label="Default Routing and Spend Controls"
                className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>Default Routing &amp; Spend Controls</span>
                  </div>
                  <span className="text-[11px] text-[var(--muted)] tabular-nums">
                    Spend today ({catalogue.spendDate}):{' '}
                    <strong className="text-[var(--text)] font-mono">
                      ${catalogue.estimatedSpendTodayUsd.toFixed(4)}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <label htmlFor="admin-default-model" className="font-medium text-[var(--muted)] block">
                      Default Model (Approved)
                    </label>
                    <select
                      id="admin-default-model"
                      value={defaultModelId}
                      onChange={(e) => setDefaultModelId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 focus:border-[var(--accent)] transition-colors"
                    >
                      {approvedModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.provider} · {getPricingText(m.pricingTier)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-fallback-model" className="font-medium text-[var(--muted)] block">
                      Safe Fallback Model (Free Tier Only)
                    </label>
                    <select
                      id="admin-fallback-model"
                      value={fallbackModelId}
                      onChange={(e) => setFallbackModelId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 focus:border-[var(--accent)] transition-colors"
                    >
                      <option value="">No automatic fallback</option>
                      {approvedFreeModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.provider} · Free)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-max-output-tokens" className="font-medium text-[var(--muted)] block">
                      Max Output Tokens (256 – 16,384)
                    </label>
                    <input
                      id="admin-max-output-tokens"
                      type="number"
                      min={256}
                      max={16384}
                      value={maxOutputTokens}
                      onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 focus:border-[var(--accent)] transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-daily-spend-cap" className="font-medium text-[var(--muted)] flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                      <span>Daily Paid Spend Cap (USD)</span>
                    </label>
                    <input
                      id="admin-daily-spend-cap"
                      type="number"
                      min={0}
                      max={500}
                      step={0.5}
                      value={dailySpendCapUsd}
                      onChange={(e) => setDailySpendCapUsd(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 focus:border-[var(--accent)] transition-colors"
                    />
                  </div>
                </div>

                {/* Server-enforced Free Models Only toggle */}
                <div className="flex items-center justify-between gap-3 py-2.5 border-t border-[var(--border)]">
                  <div>
                    <div id="admin-enforce-free-label" className="text-xs font-medium text-[var(--text)]">
                      Enforce Free Models Only (Server-Wide)
                    </div>
                    <div id="admin-enforce-free-desc" className="text-[11px] text-[var(--muted)]">
                      Rejects any paid or price-unverified model at the API level and hides them from selectors.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enforceFreeModelsOnly}
                    aria-labelledby="admin-enforce-free-label"
                    aria-describedby="admin-enforce-free-desc"
                    onClick={() => setEnforceFreeModelsOnly(!enforceFreeModelsOnly)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] ${
                      enforceFreeModelsOnly ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        enforceFreeModelsOnly ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-[var(--muted)]">
                    Strict guard: Paid models are never used as silent fallbacks for free-tier requests.
                  </p>
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    aria-busy={isSavingSettings}
                    className="px-4 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    {isSavingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                </div>
              </form>

              {/* Models List & Review Controls */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Cpu className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                    <span className="tabular-nums">Provider Models ({catalogue.models.length})</span>
                  </div>
                  <div
                    role="tablist"
                    aria-label="Filter models by review status"
                    className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg)] p-1 border border-[var(--border)] text-[11px]"
                  >
                    {(['all', 'approved', 'needs_review', 'disabled'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === tab}
                        onClick={() => setStatusFilter(tab)}
                        className={`px-2.5 py-1 rounded-lg font-medium capitalize transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                          statusFilter === tab
                            ? 'bg-[var(--surface)] text-[var(--text)] shadow-2xs border border-[var(--border)]'
                            : 'text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {tab.replace('_', ' ')} ({statusCounts[tab]})
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  role="tabpanel"
                  aria-label={`${statusFilter.replace('_', ' ')} models`}
                  className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl bg-[var(--bg)] overflow-hidden"
                >
                  {filteredModels.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-2">
                      <p className="text-xs text-[var(--muted)]">
                        No models currently match the &ldquo;{statusFilter.replace('_', ' ')}&rdquo; filter.
                      </p>
                      {statusFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setStatusFilter('all')}
                          className="px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-medium text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer transition-colors"
                        >
                          Show all models
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredModels.map((m) => {
                      const isDefault = m.id === catalogue.defaultModelId;
                      const isBusy = busyModelId === m.id;
                      return (
                        <div
                          key={m.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface)]/45 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-semibold text-sm text-[var(--text)]">
                                {m.name}
                              </span>
                              {isDefault && (
                                <span className="font-semibold text-[var(--accent)]">
                                  · Default
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                              <code className="font-mono text-[var(--text)]/80 break-all">{m.id}</code>
                              <span aria-hidden="true">·</span>
                              <span className="capitalize">{m.provider}</span>
                              <span aria-hidden="true">·</span>
                              <span className={m.pricingTier === 'free' ? 'text-[var(--success)] font-medium' : 'text-amber-600 dark:text-amber-300 font-medium'}>
                                {getPricingText(m.pricingTier)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-medium capitalize ${getStatusClass(m.status)}`}>
                                {m.status.replace('_', ' ')}
                              </span>
                            </div>

                            <p className="text-[11px] text-[var(--muted)] leading-relaxed">
                              {m.description} — {m.pricingNote}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {m.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                aria-busy={isBusy}
                                aria-label={`Approve ${m.name}`}
                                onClick={() => handleUpdateModelStatus(m.id, 'approved')}
                                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                              >
                                Approve
                              </button>
                            )}
                            {m.status !== 'needs_review' && !isDefault && (
                              <button
                                type="button"
                                disabled={isBusy}
                                aria-busy={isBusy}
                                aria-label={`Mark ${m.name} for review`}
                                onClick={() => handleUpdateModelStatus(m.id, 'needs_review')}
                                className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-medium text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                              >
                                Mark Review
                              </button>
                            )}
                            {m.status !== 'disabled' && !isDefault && (
                              <button
                                type="button"
                                disabled={isBusy}
                                aria-busy={isBusy}
                                aria-label={`Disable ${m.name}`}
                                onClick={() => handleUpdateModelStatus(m.id, 'disabled')}
                                className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-[var(--danger)] font-medium text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)] transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                              >
                                <Ban className="w-3 h-3" aria-hidden="true" />
                                <span>Disable</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
