import React, { useRef, useEffect, useState, Suspense, lazy } from 'react';
import {
  PanelLeft,
  Code2,
  Mail,
  Lightbulb,
  Languages,
  FileText,
  Calendar,
  User,
  Settings,
  Moon,
  Sun,
  ArrowDown,
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  Share2,
  Download,
  Printer,
  Copy,
  Check,
  Server
} from 'lucide-react';
import {
  AssistantMode,
  ChatMessage,
  ChatSession,
  MessageAttachment,
  ModelCatalogItem,
  ModelPreset
} from '../types/chat';
import { Message } from './Message';
import { Composer } from './Composer';
import { ModelSelector } from './ModelSelector';
import { ModeSelector } from './ModeSelector';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import { AuthUser } from './AuthModal';
import { CamelliaLogo } from './CamelliaLogo';
import { SPONSOR_LINKS } from '../data/sponsors';
import { getInitialSponsorIndex, trackAdImpression, trackAdClick } from '../utils/ads';
import {
  buildMarkdownTranscript,
  exportSessionAsMarkdown,
  exportSessionAsPdf
} from '../utils/exportChat';

const LazyCamellia3DScene = lazy(() => import('./Camellia3DScene'));

interface ChatWindowProps {
  activeSession: ChatSession;
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string, attachments: MessageAttachment[]) => void;
  onStopStreaming: () => void;
  onRegenerate: () => void;
  onEditMessage: (id: string, newText: string) => void;
  onRetry: () => void;
  onFeedback: (id: string, feedback: 'up' | 'down' | null) => void;
  onFillComposer: (prompt: string) => void;
  draftPrompt: { text: string; key: number } | null;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  models: ModelCatalogItem[];
  currentModel: string;
  currentPreset: ModelPreset;
  onSelectModel: (model: string, preset?: ModelPreset) => void;
  currentMode: AssistantMode;
  onSelectMode: (mode: AssistantMode) => void;
  freeOnly: boolean;
  enforceFreeModelsOnly?: boolean;
  onToggleFreeOnly: () => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  language: 'auto' | 'en' | 'bn';
  currentUser: AuthUser | null;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenAdminModels?: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  is3DView: boolean;
  onOpenSponsors: () => void;
  backendUnavailable?: boolean;
  isServerWaking?: boolean;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  activeSession,
  messages,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onRegenerate,
  onEditMessage,
  onRetry,
  onFeedback,
  onFillComposer,
  draftPrompt,
  isSidebarOpen,
  onToggleSidebar,
  models,
  currentModel,
  currentPreset,
  onSelectModel,
  currentMode,
  onSelectMode,
  freeOnly,
  enforceFreeModelsOnly = false,
  onToggleFreeOnly,
  webSearchEnabled,
  onToggleWebSearch,
  language,
  currentUser,
  onOpenAuth,
  onOpenSettings,
  onOpenAdminModels,
  theme,
  onToggleTheme,
  is3DView,
  onOpenSponsors,
  backendUnavailable = false,
  isServerWaking = false
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [sponsorOffset, setSponsorOffset] = useState(() => getInitialSponsorIndex(SPONSOR_LINKS.length));
  const [isSponsorPaused, setIsSponsorPaused] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const isNearBottomRef = useRef(true);

  const featuredSponsors = [
    SPONSOR_LINKS[sponsorOffset % SPONSOR_LINKS.length],
    SPONSOR_LINKS[(sponsorOffset + 1) % SPONSOR_LINKS.length]
  ];

  useEffect(() => {
    if (messages.length > 0 || isSponsorPaused) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSponsorOffset((prev) => (prev + 2) % SPONSOR_LINKS.length);
      }
    }, 45000);
    return () => window.clearInterval(interval);
  }, [messages.length, isSponsorPaused]);

  useEffect(() => {
    if (messages.length !== 0) return;
    const first = SPONSOR_LINKS[sponsorOffset % SPONSOR_LINKS.length];
    const second = SPONSOR_LINKS[(sponsorOffset + 1) % SPONSOR_LINKS.length];
    if (first) trackAdImpression(first, 'welcome_featured');
    if (second) trackAdImpression(second, 'welcome_featured');
  }, [messages.length, sponsorOffset]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom && messages.length > 0);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el && isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming]);

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      isNearBottomRef.current = true;
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  const handleCopyTranscript = async () => {
    const md = buildMarkdownTranscript(activeSession);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedTranscript(true);
      setTimeout(() => setCopiedTranscript(false), 2000);
    } catch {
      // ignore if clipboard blocked
    }
    setIsExportOpen(false);
  };

  let lastUserMessageIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      lastUserMessageIndex = i;
      break;
    }
  }

  const suggestedPrompts = [
    {
      title: 'Write an email',
      subtitle: 'Polished outreach, follow-up, or business reply',
      icon: Mail,
      prompt: 'Write a polite, concise email to a client confirming our upcoming project timeline and next steps: '
    },
    {
      title: 'Debug my code',
      subtitle: 'Find root causes, edge cases, and clean fixes',
      icon: Code2,
      prompt: 'Debug this code snippet, explain what caused the issue, and show the corrected version:\n\n'
    },
    {
      title: 'Explain a concept',
      subtitle: 'Step-by-step intuition with clear analogies',
      icon: Lightbulb,
      prompt: 'Explain the following concept clearly with an everyday analogy and key takeaways: '
    },
    {
      title: 'Translate text',
      subtitle: 'Preserve tone, clarity, and formatting across languages',
      icon: Languages,
      prompt: 'Translate the following text into English (keeping the original tone and formatting):\n\n'
    },
    {
      title: 'Summarize a document',
      subtitle: 'Distill PDFs, articles, or notes into action points',
      icon: FileText,
      prompt: 'Summarize the key points, decisions, and action items from this document or text:\n\n'
    },
    {
      title: 'Plan my week',
      subtitle: 'Focused schedule with realistic daily milestones',
      icon: Calendar,
      prompt: 'Help me plan my upcoming week around these priorities and deadlines:\n\n'
    }
  ];

  return (
    <div
      className={`flex-1 flex flex-col h-full text-[var(--text)] min-w-0 relative overflow-x-hidden ${
        is3DView ? 'bg-[#eaf1f7] dark:bg-[#0b0e14]' : 'camellia-garden-bg'
      }`}
    >
      {/* Dynamic Three.js 3D Room Canvas Behind Chat Interface */}
      {is3DView && (
        <Suspense fallback={null}>
          <LazyCamellia3DScene theme={theme} isStreaming={isStreaming} />
        </Suspense>
      )}

      {/* Top Header Bar */}
      <header
        className={`h-14 border-b border-[var(--border)] px-2 sm:px-4 flex items-center justify-between gap-1 sm:gap-2 shrink-0 z-20 ${
          is3DView
            ? 'bg-[var(--surface)]/92'
            : 'bg-[var(--header-bg)] backdrop-blur-md'
        }`}
      >
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
            title={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-label={isSidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          {!isSidebarOpen && (
            <div className="hidden lg:flex items-center gap-2 whitespace-nowrap shrink-0 mr-1">
              <CamelliaLogo size={20} />
              <span className="font-semibold text-sm tracking-tight text-[var(--text)]">
                Camellia AI
              </span>
              <span className="text-xs text-[var(--muted)]">
                · Assistant of M R S
              </span>
            </div>
          )}

          <ModelSelector
            models={models}
            currentModel={currentModel}
            currentPreset={currentPreset}
            onSelectModel={onSelectModel}
            freeOnly={freeOnly}
            enforceFreeModelsOnly={enforceFreeModelsOnly}
            onToggleFreeOnly={onToggleFreeOnly}
            isAdmin={currentUser?.role === 'admin'}
            onOpenAdminModels={onOpenAdminModels}
            is3DView={is3DView}
          />

          <ModeSelector
            currentMode={currentMode}
            onSelectMode={onSelectMode}
            is3DView={is3DView}
          />
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <PWAInstallButton />

          {/* Share / Export Menu */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setIsExportOpen((o) => !o)}
              disabled={messages.length === 0}
              aria-expanded={isExportOpen}
              aria-label="Share or export conversation"
              title={messages.length === 0 ? 'Send a message to export' : 'Share or export chat'}
              className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {isExportOpen && messages.length > 0 && (
              <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl p-1.5 z-50 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    exportSessionAsMarkdown(activeSession);
                    setIsExportOpen(false);
                  }}
                  className="w-full min-h-10 px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)] flex items-center gap-2.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Export Markdown (.md)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportSessionAsPdf(activeSession);
                    setIsExportOpen(false);
                  }}
                  className="w-full min-h-10 px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)] flex items-center gap-2.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Export / Print PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyTranscript}
                  className="w-full min-h-10 px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)] flex items-center gap-2.5 cursor-pointer"
                >
                  {copiedTranscript ? (
                    <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[var(--muted)]" />
                  )}
                  <span>Copy full transcript</span>
                </button>
              </div>
            )}
          </div>

          {currentUser?.role === 'admin' && onOpenAdminModels && (
            <button
              type="button"
              onClick={onOpenAdminModels}
              className="hidden sm:flex min-h-9 min-w-9 items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--accent)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
              title="Manage Model Catalogue (Admin)"
              aria-label="Manage Model Catalogue (Admin)"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-11 sm:min-h-9 flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--text)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
            title={currentUser ? `Account: ${currentUser.username}` : 'Log in / Sign up'}
            aria-label={currentUser ? `Account: ${currentUser.username}` : 'Log in or Sign up'}
          >
            <div className="w-6 h-6 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0">
              <User className="w-3.5 h-3.5" />
            </div>
            <span className="hidden md:inline-block text-xs font-medium max-w-[100px] truncate">
              {currentUser ? currentUser.username : 'Account'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* PWA Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Render Cold-Start Wake-Up Progress Banner */}
      {isServerWaking && (
        <div
          role="status"
          aria-live="polite"
          className="z-20 px-4 py-2.5 bg-[var(--surface)]/95 border-b border-[var(--border)] text-xs space-y-1.5"
        >
          <div className="max-w-[760px] mx-auto flex items-center gap-2 text-[var(--text)]">
            <Server className="w-3.5 h-3.5 text-[var(--accent)] animate-pulse shrink-0" />
            <span>Waking up the server, this can take up to a minute...</span>
          </div>
          <div className="max-w-[760px] mx-auto h-1 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-[var(--accent)] animate-pulse" />
          </div>
        </div>
      )}

      {/* Static Hosting Notice (only shown if backend returns static HTML / 404) */}
      {backendUnavailable && (
        <div className="z-20 px-4 py-2.5 bg-amber-500/12 border-b border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Backend server unreachable. Configure your Express/Render Backend URL in Settings or retry.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-9 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            Connect Backend
          </button>
        </div>
      )}

      {/* Main Messages Scroll Area */}
      <main
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto min-h-0 flex flex-col relative z-10"
      >
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 sm:py-8 max-w-[760px] mx-auto w-full text-center my-auto">
            <div
              className={`space-y-3 mb-7 ${
                is3DView
                  ? 'px-6 py-5 rounded-3xl bg-[var(--surface)]/80 border border-[var(--border)] shadow-sm'
                  : ''
              }`}
            >
              <div className="w-14 h-14 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center mx-auto shadow-xs">
                <CamelliaLogo size={36} />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-[var(--accent)]">
                  Camellia AI · Assistant of M R S
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance text-[var(--text)]">
                  How can I help today?
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-[var(--muted)] max-w-md mx-auto leading-relaxed">
                Free everyday AI for writing, coding, math, live web research, PDF/DOCX reading, translation, and planning.
              </p>
            </div>

            {/* 6 Suggestion Cards — clicking a card fills the composer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 w-full text-left">
              {suggestedPrompts.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => onFillComposer(card.prompt)}
                    data-testid={`suggestion-card-${idx}`}
                    className={`min-h-11 p-3.5 sm:p-4 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)]/45 transition-all text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
                      is3DView
                        ? 'bg-[var(--surface)]/88 hover:bg-[var(--surface)]'
                        : 'bg-[var(--surface)]/88 hover:bg-[var(--surface)] shadow-2xs hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <div className="p-1.5 rounded-lg bg-[var(--surface-elevated)] text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-semibold text-xs sm:text-sm text-[var(--text)] transition-colors">
                        {card.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--muted)] leading-relaxed pl-7">
                      {card.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Featured Sponsored Partners */}
            <div
              onMouseEnter={() => setIsSponsorPaused(true)}
              onMouseLeave={() => setIsSponsorPaused(false)}
              onFocus={() => setIsSponsorPaused(true)}
              onBlur={() => setIsSponsorPaused(false)}
              className="w-full mt-6 pt-5 border-t border-[var(--border)] text-left space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                <span>Sponsored Partners</span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSponsorOffset((prev) => (prev + 2) % SPONSOR_LINKS.length)}
                    className="inline-flex items-center gap-1 hover:text-[var(--text)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSponsors}
                    className="font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    View all {SPONSOR_LINKS.length}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {featuredSponsors.map((sponsor) => (
                  <a
                    key={sponsor.id}
                    href={sponsor.url}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={() => trackAdClick(sponsor, 'welcome_featured')}
                    className={`p-3.5 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)]/45 transition-colors flex flex-col justify-between gap-1.5 group ${
                      is3DView
                        ? 'bg-[var(--surface)]/88 hover:bg-[var(--surface)]'
                        : 'bg-[var(--surface)]/82 hover:bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                      <span className="truncate">Sponsored · {sponsor.category}</span>
                      <ExternalLink className="w-3 h-3 text-[var(--muted)] group-hover:text-[var(--accent)] shrink-0" />
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)] transition-colors truncate">
                      {sponsor.name}
                    </div>
                    <p className="text-[11px] text-[var(--muted)] line-clamp-1">
                      {sponsor.tagline}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 pb-4">
            {messages.map((msg, index) => (
              <Message
                key={msg.id}
                message={msg}
                isLastAssistant={index === messages.length - 1 && msg.role === 'assistant'}
                canEdit={msg.role === 'user' && index === lastUserMessageIndex}
                onRegenerate={onRegenerate}
                onEditMessage={onEditMessage}
                onRetry={onRetry}
                onFeedback={onFeedback}
                is3DView={is3DView}
              />
            ))}
          </div>
        )}
      </main>

      {/* Scroll to bottom button */}
      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to bottom"
          className="min-h-11 min-w-11 flex items-center justify-center absolute bottom-32 right-5 z-20 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-lg text-[var(--muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
      )}

      {/* Sticky Bottom Composer */}
      <div
        className={`shrink-0 pt-2 z-10 ${
          is3DView
            ? 'bg-gradient-to-t from-[#eaf1f7]/92 via-[#eaf1f7]/60 dark:from-[#0b0e14]/92 dark:via-[#0b0e14]/60 to-transparent'
            : 'bg-gradient-to-t from-[var(--bg)] via-[var(--bg)]/95 to-transparent'
        }`}
      >
        <Composer
          onSendMessage={onSendMessage}
          isStreaming={isStreaming}
          onStopStreaming={onStopStreaming}
          webSearchEnabled={webSearchEnabled}
          onToggleWebSearch={onToggleWebSearch}
          language={language}
          is3DView={is3DView}
          onOpenSponsors={onOpenSponsors}
          draftPrompt={draftPrompt}
        />
      </div>
    </div>
  );
};
