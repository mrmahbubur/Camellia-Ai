import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Check,
  Sparkles,
  Code2,
  PenLine,
  BookOpen,
  GraduationCap,
  Languages,
  BarChart3
} from 'lucide-react';
import { AssistantMode, ASSISTANT_MODES } from '../types/chat';

interface ModeSelectorProps {
  currentMode: AssistantMode;
  onSelectMode: (mode: AssistantMode) => void;
  is3DView?: boolean;
}

const MODE_ICONS: Record<AssistantMode, React.ComponentType<{ className?: string }>> = {
  general: Sparkles,
  coder: Code2,
  writer: PenLine,
  researcher: BookOpen,
  tutor: GraduationCap,
  translator: Languages,
  analyst: BarChart3,
};

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  currentMode,
  onSelectMode,
  is3DView = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const active = ASSISTANT_MODES.find((m) => m.id === currentMode) || ASSISTANT_MODES[0];
  const ActiveIcon = MODE_ICONS[active.id] || Sparkles;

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

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`Assistant mode: ${active.label}`}
        data-testid="mode-selector-trigger"
        className="min-h-11 sm:min-h-9 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-white/8 text-[var(--text)] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
      >
        <ActiveIcon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
        <span className="hidden xs:inline sm:inline truncate max-w-[96px]">{active.label}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[var(--muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Select assistant mode"
          className={`absolute left-0 sm:left-auto sm:right-0 mt-2 w-72 max-w-[90vw] rounded-2xl border border-[var(--border)] shadow-2xl p-1.5 z-50 space-y-0.5 ${
            is3DView
              ? 'bg-[var(--surface)]/98'
              : 'bg-[var(--surface)]/96 backdrop-blur-md'
          }`}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--muted)]">
            Assistant Mode
          </div>
          {ASSISTANT_MODES.map((mode) => {
            const Icon = MODE_ICONS[mode.id];
            const isSelected = mode.id === active.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelectMode(mode.id);
                  setIsOpen(false);
                }}
                className={`w-full min-h-11 text-left px-2.5 py-2 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer ${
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
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{mode.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">{mode.shortDesc}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
