import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  MessageSquare,
  Trash2,
  Edit2,
  Check,
  X,
  Settings,
  Moon,
  Sun,
  User,
  PanelLeftClose,
  Box,
  ExternalLink,
  ChevronRight,
  Pin,
  PinOff
} from 'lucide-react';
import { ChatSession } from '../types/chat';
import { AuthUser } from './AuthModal';
import { CamelliaLogo } from './CamelliaLogo';
import { SPONSOR_LINKS } from '../data/sponsors';
import { getInitialSponsorIndex, trackAdImpression, trackAdClick } from '../utils/ads';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onTogglePinSession: (id: string) => void;
  onClearAllSessions: () => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  currentUser: AuthUser | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  is3DView: boolean;
  onToggle3DView: () => void;
  onOpenSponsors: () => void;
  onOpenLegal?: (tab: 'privacy' | 'terms' | 'contact') => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onToggle,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onRenameSession,
  onTogglePinSession,
  onClearAllSessions,
  onOpenSettings,
  onOpenAuth,
  currentUser,
  theme,
  onToggleTheme,
  is3DView,
  onToggle3DView,
  onOpenSponsors,
  onOpenLegal,
  searchInputRef
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [sponsorIndex, setSponsorIndex] = useState(() => getInitialSponsorIndex(SPONSOR_LINKS.length));
  const [isSponsorPaused, setIsSponsorPaused] = useState(false);
  const activeSponsor = SPONSOR_LINKS[sponsorIndex % SPONSOR_LINKS.length];

  useEffect(() => {
    if (!isOpen || isSponsorPaused) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setSponsorIndex((prev) => (prev + 1) % SPONSOR_LINKS.length);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [isOpen, isSponsorPaused]);

  useEffect(() => {
    if (isOpen && activeSponsor) {
      trackAdImpression(activeSponsor, 'sidebar_card');
    }
  }, [isOpen, activeSponsor]);

  const filteredSessions = sessions.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.messages.some((m) => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const startRename = (s: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(s.id);
    setEditTitle(s.title);
  };

  const confirmRename = (id: string, e: React.MouseEvent | React.FormEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (editTitle.trim()) {
      onRenameSession(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  // Separate pinned conversations first, then group unpinned chronologically
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const weekStart = todayStart - 7 * 86400000;

  const pinnedSessions: ChatSession[] = [];
  const todaySessions: ChatSession[] = [];
  const yesterdaySessions: ChatSession[] = [];
  const pastWeekSessions: ChatSession[] = [];
  const olderSessions: ChatSession[] = [];

  for (const s of filteredSessions) {
    if (s.pinned) {
      pinnedSessions.push(s);
      continue;
    }
    const sTime = new Date(s.updatedAt || s.createdAt).getTime();
    if (sTime >= todayStart) {
      todaySessions.push(s);
    } else if (sTime >= yesterdayStart) {
      yesterdaySessions.push(s);
    } else if (sTime >= weekStart) {
      pastWeekSessions.push(s);
    } else {
      olderSessions.push(s);
    }
  }

  const renderGroup = (title: string, groupList: ChatSession[]) => {
    if (groupList.length === 0) return null;
    return (
      <div className="mb-4">
        <div className="px-3 pb-1 text-[11px] font-medium text-[var(--muted)]">
          {title}
        </div>
        <div className="space-y-1">
          {groupList.map((s) => {
            const isActive = s.id === activeSessionId;
            const isEditing = s.id === editingId;

            return (
              <div
                key={s.id}
                onClick={() => onSelectSession(s.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSession(s.id);
                  }
                }}
                className={`group relative min-h-11 sm:min-h-9 flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
                  isActive
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] font-medium border border-[var(--border)]'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-elevated)]/60 hover:text-[var(--text)] border border-transparent'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => confirmRename(s.id, e)}
                    className="flex items-center gap-1 w-full"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-[var(--surface)] border border-[var(--accent)] text-xs px-2 py-1 rounded text-[var(--text)] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="p-1 hover:text-[var(--accent)] text-[var(--muted)] cursor-pointer"
                      title="Save title"
                      aria-label="Save title"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelRename}
                      className="p-1 hover:text-[var(--danger)] text-[var(--muted)] cursor-pointer"
                      title="Cancel"
                      aria-label="Cancel rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-1.5">
                      {s.pinned ? (
                        <Pin className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
                      ) : (
                        <MessageSquare className="w-4 h-4 shrink-0 text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors" />
                      )}
                      <span className="truncate">{s.title || 'New conversation'}</span>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePinSession(s.id);
                        }}
                        className="p-1 hover:text-[var(--accent)] text-[var(--muted)] transition-colors cursor-pointer"
                        title={s.pinned ? 'Unpin conversation' : 'Pin conversation'}
                        aria-label={s.pinned ? 'Unpin conversation' : 'Pin conversation'}
                      >
                        {s.pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => startRename(s, e)}
                        className="p-1 hover:text-[var(--text)] text-[var(--muted)] transition-colors cursor-pointer"
                        title="Rename conversation"
                        aria-label="Rename conversation"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(s.id);
                        }}
                        className="p-1 hover:text-[var(--danger)] text-[var(--muted)] transition-colors cursor-pointer"
                        title="Delete conversation"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      {isOpen && (
        <div
          onClick={onToggle}
          className={`fixed inset-0 bg-black/50 z-30 md:hidden transition-opacity ${
            is3DView ? '' : 'backdrop-blur-xs'
          }`}
        />
      )}

      <aside
        aria-label="Chat history sidebar"
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 sm:w-72 flex flex-col border-r border-[var(--border)] transition-transform duration-200 ease-out shrink-0 select-none ${
          is3DView
            ? 'bg-[var(--surface)]/96'
            : 'bg-[var(--sidebar-bg)] backdrop-blur-md'
        } ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0 md:opacity-0 md:overflow-hidden md:border-none'
        }`}
      >
        {/* Top Header & New Chat */}
        <div className="p-3.5 space-y-3 border-b border-[var(--border)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 flex items-center justify-center shrink-0">
                <CamelliaLogo size={20} />
              </div>
              <div className="min-w-0">
                <span className="font-semibold text-[var(--text)] text-sm tracking-tight whitespace-nowrap block">
                  Camellia <span className="text-[var(--accent)]">AI</span>
                </span>
                <span className="text-[10.5px] text-[var(--muted)] whitespace-nowrap block truncate">
                  Assistant of M R S
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggle}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors md:hidden cursor-pointer"
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onNewChat}
            className="w-full min-h-11 flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)] text-xs sm:text-sm font-medium transition-all shadow-2xs group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[var(--accent)] group-hover:rotate-90 transition-transform duration-200" />
              <span>New chat</span>
            </div>
            <kbd className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--muted)] border border-[var(--border)]">
              ⌘⇧O
            </kbd>
          </button>

          {/* Search conversations */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[var(--muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats... (⌘K)"
              aria-label="Search chats"
              className="w-full min-h-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg pl-8 pr-7 py-1.5 text-xs text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-2 p-0.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Conversation List */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-8 text-[var(--muted)] text-xs">
              {searchQuery ? 'No matching conversations.' : 'No conversations yet.'}
            </div>
          ) : (
            <>
              {renderGroup('Pinned', pinnedSessions)}
              {renderGroup('Today', todaySessions)}
              {renderGroup('Yesterday', yesterdaySessions)}
              {renderGroup('Previous 7 Days', pastWeekSessions)}
              {renderGroup('Older', olderSessions)}
            </>
          )}
        </div>

        {/* Sponsored Partner Compact Placement */}
        <div
          onMouseEnter={() => setIsSponsorPaused(true)}
          onMouseLeave={() => setIsSponsorPaused(false)}
          onFocus={() => setIsSponsorPaused(true)}
          onBlur={() => setIsSponsorPaused(false)}
          className="px-3 pt-2.5 pb-2 border-t border-[var(--border)] space-y-1.5"
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
            <span>Sponsored · {activeSponsor.category}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSponsors}
                className="font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
              >
                All ({SPONSOR_LINKS.length})
              </button>
              <button
                type="button"
                onClick={() => setSponsorIndex((i) => (i + 1) % SPONSOR_LINKS.length)}
                aria-label="Next sponsor link"
                title="Next sponsor link"
                className="p-0.5 rounded hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <a
            href={activeSponsor.url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAdClick(activeSponsor, 'sidebar_card')}
            className="group block px-3 py-2 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] hover:border-[var(--accent)]/40 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text)] group-hover:text-[var(--accent)] truncate">
                {activeSponsor.name}
              </span>
              <ExternalLink className="w-3 h-3 text-[var(--muted)] group-hover:text-[var(--accent)] shrink-0" />
            </div>
            <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
              {activeSponsor.ctaLabel} · uplcm.com
            </p>
          </a>
        </div>

        {/* 3D Room Scene Toggle */}
        <div className="px-3 pt-2 pb-1 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={onToggle3DView}
            aria-pressed={is3DView}
            data-testid="toggle-3d-view"
            className={`w-full min-h-10 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
              is3DView
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                : 'bg-[var(--surface-elevated)]/70 border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]/35'
            }`}
            title={is3DView ? 'Turn off 3D View canvas' : 'Enable interactive 3D room scene behind chat'}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Box className={`w-4 h-4 shrink-0 ${is3DView ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`} />
              <span>3D View</span>
            </span>
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                is3DView
                  ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                  : 'bg-black/5 dark:bg-white/8 text-[var(--muted)]'
              }`}
            >
              {is3DView ? 'On' : 'Off'}
            </span>
          </button>
        </div>

        {/* Device History Notice & Clear Control */}
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
          <span className="truncate">Saved locally in browser</span>
          {confirmClearAll ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClearAllSessions();
                  setConfirmClearAll(false);
                }}
                className="text-[var(--danger)] hover:underline font-semibold cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="text-[var(--muted)] hover:text-[var(--danger)] font-medium transition-colors cursor-pointer shrink-0"
              title="Clear all saved conversations on this device"
            >
              Clear
            </button>
          )}
        </div>

        {/* Bottom Profile & Settings Bar */}
        <div className="p-3 border-t border-[var(--border)] space-y-2">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex-1 min-h-11 sm:min-h-10 flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors truncate cursor-pointer"
              title={currentUser ? `Account: ${currentUser.username}` : 'Log in or create account'}
            >
              <div className="w-6 h-6 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
              <span className="truncate">
                {currentUser ? currentUser.username : 'Account'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {onOpenLegal && (
            <div className="flex items-center justify-center gap-2 text-[11px] text-[var(--muted)] pt-0.5">
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Terms
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal('contact')}
                className="hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                Contact
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
