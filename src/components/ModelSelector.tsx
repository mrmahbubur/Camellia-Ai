import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Sparkles,
  Zap,
  Check,
  SlidersHorizontal,
  Cpu,
  ShieldCheck,
  Info,
  Code2,
  Gauge
} from 'lucide-react';
import {
  ModelCatalogItem,
  ModelPreset,
  MODEL_PRESETS,
  ModelProvider
} from '../types/chat';

interface ModelSelectorProps {
  models: ModelCatalogItem[];
  currentModel: string;
  currentPreset: ModelPreset;
  onSelectModel: (model: string, preset?: ModelPreset) => void;
  freeOnly: boolean;
  enforceFreeModelsOnly?: boolean;
  onToggleFreeOnly: () => void;
  isAdmin?: boolean;
  onOpenAdminModels?: () => void;
  is3DView?: boolean;
}

function getProviderLabel(provider: ModelProvider): string {
  switch (provider) {
    case 'gemini':
      return 'Gemini';
    case 'anthropic':
      return 'Anthropic';
    case 'openrouter':
      return 'OpenRouter';
    default:
      return provider;
  }
}

function getPricingLabel(tier: ModelCatalogItem['pricingTier']): string {
  if (tier === 'free') return 'Free';
  if (tier === 'paid') return 'Paid';
  return 'Price not verified';
}

function resolveModelIdForPreset(preset: ModelPreset, models: ModelCatalogItem[]): string {
  const configured = models.filter((m) => m.providerConfigured);
  const freePool = configured.filter((m) => m.pricingTier === 'free');
  const pool = freePool.length > 0 ? freePool : configured;

  if (preset === 'fast') {
    return (
      pool.find((m) => m.id === 'gemini-3.1-flash-lite')?.id ||
      pool.find((m) => m.tag.toLowerCase().includes('fast'))?.id ||
      pool[0]?.id ||
      'gemini-3.1-flash-lite'
    );
  }
  if (preset === 'smart') {
    return (
      pool.find((m) => m.id === 'gemini-4-hydrogen')?.id ||
      pool.find((m) => m.capabilities.thinking)?.id ||
      pool[0]?.id ||
      'gemini-4-hydrogen'
    );
  }
  if (preset === 'coding') {
    return (
      pool.find((m) => /deepseek|qwen|coder|codestral/i.test(m.id + ' ' + m.name))?.id ||
      pool.find((m) => m.id === 'gemini-4-hydrogen')?.id ||
      pool.find((m) => m.id === 'openrouter/free')?.id ||
      pool[0]?.id ||
      'gemini-4-hydrogen'
    );
  }
  // 'auto'
  return (
    pool.find((m) => m.isDefault)?.id ||
    pool.find((m) => m.id === 'gemini-4-hydrogen')?.id ||
    pool[0]?.id ||
    'gemini-4-hydrogen'
  );
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  models,
  currentModel,
  currentPreset,
  onSelectModel,
  freeOnly,
  enforceFreeModelsOnly = false,
  onToggleFreeOnly,
  isAdmin,
  onOpenAdminModels,
  is3DView = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const configuredModels = models.filter((m) => m.providerConfigured);
  const displayModels: ModelCatalogItem[] =
    configuredModels.length > 0
      ? configuredModels
      : [
          {
            id: currentModel || 'gemini-4-hydrogen',
            provider: 'gemini',
            name: currentModel === 'gemini-3.1-flash-lite' ? 'Gemini 3.1 Flash Lite' : 'Camellia V.2',
            tag: 'Default · Grounded',
            description: 'Default adaptive multimodal model.',
            pricingTier: 'free',
            pricingNote: 'Free tier / quota limited',
            capabilities: { streaming: true, searchGrounding: true, thinking: true, multimodal: true },
            isDefault: true,
            providerConfigured: true
          }
        ];

  const activeModel =
    displayModels.find((m) => m.id === currentModel) ||
    displayModels.find((m) => m.isDefault) ||
    displayModels[0];

  const activePresetOption = MODEL_PRESETS.find((p) => p.id === currentPreset);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const getIcon = (m: ModelCatalogItem) => {
    if (m.provider === 'gemini' && m.capabilities.thinking) return Zap;
    if (m.provider === 'anthropic' || m.provider === 'openrouter') return Cpu;
    return Sparkles;
  };

  const presetIcons: Record<ModelPreset, React.ComponentType<{ className?: string }>> = {
    auto: Sparkles,
    fast: Zap,
    smart: Gauge,
    coding: Code2,
  };

  const effectiveFreeOnly = enforceFreeModelsOnly || freeOnly;

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        data-testid="model-selector-trigger"
        className="min-h-11 sm:min-h-9 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/8 text-[var(--text)] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
      >
        <span className="max-w-[125px] sm:max-w-[190px] truncate">
          {activePresetOption ? `${activePresetOption.label} · ${activeModel.name}` : activeModel.name}
        </span>
        <span className="hidden lg:inline text-xs font-normal text-[var(--muted)]">
          · {getPricingLabel(activeModel.pricingTier)}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-[var(--muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className={`absolute left-0 mt-2 w-80 sm:w-96 max-w-[92vw] rounded-2xl border border-[var(--border)] shadow-2xl p-2 z-50 space-y-2 ${
            is3DView
              ? 'bg-[var(--surface)]/98'
              : 'bg-[var(--surface)]/96 backdrop-blur-md'
          }`}
        >
          {/* Friendly Quick Presets */}
          <div className="space-y-1.5">
            <div className="px-2 text-[11px] font-semibold text-[var(--muted)]">
              Quick Presets (Free Failover)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MODEL_PRESETS.map((preset) => {
                const Icon = presetIcons[preset.id];
                const isSelected = currentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const targetId = resolveModelIdForPreset(preset.id, displayModels);
                      onSelectModel(targetId, preset.id);
                      setIsOpen(false);
                    }}
                    className={`min-h-11 p-2 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)]/35 text-[var(--text)]'
                        : 'bg-[var(--surface-elevated)]/60 border-[var(--border)] hover:border-[var(--accent)]/30 text-[var(--text)]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        isSelected ? 'text-[var(--accent)]' : 'text-[var(--muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="text-[10.5px] text-[var(--muted)] line-clamp-1">{preset.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Free models only toggle */}
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)]">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-[var(--text)] truncate">
                  Free models only
                </div>
                <div className="text-[11px] text-[var(--muted)] truncate">
                  {enforceFreeModelsOnly ? 'Enforced by administrator' : 'Blocks paid/unverified models'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={effectiveFreeOnly}
              disabled={enforceFreeModelsOnly}
              onClick={onToggleFreeOnly}
              className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 ${
                enforceFreeModelsOnly ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
              } ${effectiveFreeOnly ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'}`}
              title={enforceFreeModelsOnly ? 'Enforced globally by admin' : 'Toggle free models only'}
            >
              <div
                className={`w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                  effectiveFreeOnly ? 'translate-x-4.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Specific Models */}
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-semibold text-[var(--muted)]">
              Available Models
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1 pr-0.5" role="listbox">
              {displayModels.map((m) => {
                const Icon = getIcon(m);
                const isSelected = m.id === activeModel.id;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    key={m.id}
                    onClick={() => {
                      onSelectModel(m.id, currentPreset);
                      setIsOpen(false);
                    }}
                    className={`w-full min-h-11 text-left p-2.5 rounded-xl transition-colors flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--text)] border border-[var(--accent)]/30'
                        : 'hover:bg-[var(--surface-elevated)] text-[var(--text)] border border-transparent'
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--muted)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs sm:text-sm truncate">{m.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] mt-0.5">
                        <span>{getProviderLabel(m.provider)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            m.pricingTier === 'free'
                              ? 'text-[var(--success)] font-medium'
                              : 'text-amber-600 dark:text-amber-300 font-medium'
                          }
                        >
                          {getPricingLabel(m.pricingTier)}
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--muted)] line-clamp-2 mt-1 leading-relaxed">
                        {m.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-2.5 py-2 border-t border-[var(--border)] text-[11px] text-[var(--muted)] flex items-start gap-2 leading-snug">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent)]" />
            <span>
              Automatically fails over across free models if a provider quota is busy. Paid models require confirmation.
            </span>
          </div>

          {isAdmin && onOpenAdminModels && (
            <div className="pt-1 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenAdminModels();
                }}
                className="w-full min-h-10 px-3 py-2 rounded-xl text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Manage Models &amp; Catalogue</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
