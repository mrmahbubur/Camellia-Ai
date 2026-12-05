import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal, AuthUser } from './components/AuthModal';
import { AdminModelsModal } from './components/AdminModelsModal';
import { PaidModelConfirmModal } from './components/PaidModelConfirmModal';
import { SponsorsModal } from './components/SponsorsModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import {
  ChatMessage,
  ChatSession,
  MessageAttachment,
  UserSettings,
  ModelCatalogItem,
  ModelCatalogResponse,
  ModelProvider,
  ModelPreset,
  AssistantMode,
  DEFAULT_USER_SETTINGS,
  getSystemTheme,
  normalizeModelId
} from './types/chat';
import { getApiUrl, isJsonResponse, getApiBaseUrl, verifySameOriginBackend } from './utils/api';
import { trackAnalyticsEvent } from './utils/analytics';

const SESSIONS_STORAGE_KEY = 'camellia_chat_sessions';
const ACTIVE_SESSION_STORAGE_KEY = 'camellia_active_session_id';
const SETTINGS_STORAGE_KEY = 'camellia_user_settings';

function generateUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function toValidIsoTimestamp(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim() && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return fallback;
}

function createInitialSession(model?: string): ChatSession {
  const now = new Date().toISOString();
  return {
    id: generateUniqueId('session'),
    title: 'New conversation',
    messages: [],
    createdAt: now,
    updatedAt: now,
    model: normalizeModelId(model),
    pinned: false
  };
}

function sanitizeRestoredSessions(raw: unknown): ChatSession[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [createInitialSession()];
  }

  const seenSessionIds = new Set<string>();
  const now = new Date().toISOString();
  const valid: ChatSession[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rawSession = item as Partial<ChatSession>;
    if (!Array.isArray(rawSession.messages)) continue;

    let sessionId =
      typeof rawSession.id === 'string' && rawSession.id.trim()
        ? rawSession.id.trim()
        : generateUniqueId('session');

    if (seenSessionIds.has(sessionId)) {
      sessionId = generateUniqueId('session');
    }
    seenSessionIds.add(sessionId);

    const seenMessageIds = new Set<string>();
    const sanitizedMessages: ChatMessage[] = [];

    for (const rawMsg of rawSession.messages) {
      if (!rawMsg || typeof rawMsg !== 'object') continue;
      const role = rawMsg.role === 'user' || rawMsg.role === 'assistant' ? rawMsg.role : null;
      if (!role) continue;

      let msgId =
        typeof rawMsg.id === 'string' && rawMsg.id.trim()
          ? rawMsg.id.trim()
          : generateUniqueId(role === 'user' ? 'msg' : 'asst');

      if (seenMessageIds.has(msgId)) {
        msgId = generateUniqueId(role === 'user' ? 'msg' : 'asst');
      }
      seenMessageIds.add(msgId);

      const safeSources = Array.isArray(rawMsg.sources)
        ? rawMsg.sources.filter((src) => {
            if (!src || typeof src.uri !== 'string') return false;
            try {
              const parsed = new URL(src.uri);
              return parsed.protocol === 'https:' || parsed.protocol === 'http:';
            } catch {
              return false;
            }
          })
        : undefined;

      sanitizedMessages.push({
        ...rawMsg,
        id: msgId,
        role,
        text: typeof rawMsg.text === 'string' ? rawMsg.text : '',
        timestamp: toValidIsoTimestamp(rawMsg.timestamp, now),
        ...(safeSources ? { sources: safeSources } : {}),
        isStreaming: false
      });
    }

    const createdAt = toValidIsoTimestamp(rawSession.createdAt, now);
    const updatedAt = toValidIsoTimestamp(rawSession.updatedAt, createdAt);

    valid.push({
      id: sessionId,
      title:
        typeof rawSession.title === 'string' && rawSession.title.trim()
          ? rawSession.title.trim()
          : 'New conversation',
      messages: sanitizedMessages,
      createdAt,
      updatedAt,
      model: normalizeModelId(rawSession.model),
      pinned: Boolean(rawSession.pinned)
    });
  }

  return valid.length > 0 ? valid : [createInitialSession()];
}

export function App() {
  const [settings, setSettings] = useState<UserSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const hasExplicitTheme = Boolean(parsed?.themePreferenceSet);
        return {
          ...DEFAULT_USER_SETTINGS,
          ...parsed,
          theme: hasExplicitTheme && (parsed.theme === 'dark' || parsed.theme === 'light')
            ? parsed.theme
            : getSystemTheme(),
          model: normalizeModelId(parsed?.model),
          modelPreset: parsed?.modelPreset || 'auto',
          mode: parsed?.mode || 'general'
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      ...DEFAULT_USER_SETTINGS,
      theme: getSystemTheme(),
      themePreferenceSet: false
    };
  });

  // Follow OS theme changes if user hasn't explicitly toggled a custom preference
  useEffect(() => {
    if (settings.themePreferenceSet || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      setSettings((prev) =>
        prev.themePreferenceSet ? prev : { ...prev, theme: e.matches ? 'dark' : 'light' }
      );
    };
    mq.addEventListener?.('change', handleChange);
    return () => mq.removeEventListener?.('change', handleChange);
  }, [settings.themePreferenceSet]);

  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (saved) {
        return sanitizeRestoredSessions(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    }
    return [createInitialSession(settings.model)];
  });

  const sessionsRef = useRef<ChatSession[]>(sessions);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      const savedId = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (savedId && sessions.some((s) => s.id === savedId)) {
        return savedId;
      }
    } catch {
      // ignore storage errors
    }
    return sessions[0]?.id || createInitialSession().id;
  });

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, activeSessionId);
    } catch {
      // ignore storage errors
    }
  }, [activeSessionId]);

  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAdminModelsOpen, setIsAdminModelsOpen] = useState(false);
  const [isSponsorsOpen, setIsSponsorsOpen] = useState(false);
  const [legalModalState, setLegalModalState] = useState<{ open: boolean; tab: LegalTab }>({
    open: false,
    tab: 'privacy',
  });
  const [catalogModels, setCatalogModels] = useState<ModelCatalogItem[]>([]);
  const [catalogDefaultModelId, setCatalogDefaultModelId] = useState<string>('gemini-4-hydrogen');
  const [enforceFreeModelsOnly, setEnforceFreeModelsOnly] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [isServerWaking, setIsServerWaking] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState<{ text: string; key: number } | null>(null);
  const [confirmedPaidModels, setConfirmedPaidModels] = useState<string[]>([]);
  const confirmedPaidModelsRef = useRef<string[]>([]);
  const [pendingPaidRequest, setPendingPaidRequest] = useState<{
    text: string;
    attachments: MessageAttachment[];
    overrideBaseMessages?: ChatMessage[];
    modelItem: ModelCatalogItem;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const fetchModelCatalogue = useCallback(async () => {
    const applyModelsData = (data: ModelCatalogResponse) => {
      setBackendUnavailable(false);
      setIsServerWaking(false);
      setEnforceFreeModelsOnly(Boolean(data?.enforceFreeModelsOnly));
      if (!Array.isArray(data?.models)) return;
      setCatalogModels(data.models);
      if (data.models.length === 0) return;
      const nextDefault = data.defaultModelId || data.models[0].id;
      setCatalogDefaultModelId(nextDefault);

      const approvedIds = data.models.map((m) => m.id);
      setSettings((prev) => {
        if (approvedIds.includes(prev.model)) return prev;
        return {
          ...prev,
          model: normalizeModelId(prev.model, approvedIds, nextDefault)
        };
      });
    };

    const qs = settings.freeModelsOnly ? '?freeOnly=1' : '';
    const externalConfigured = Boolean(getApiBaseUrl());
    const wakeTimer = externalConfigured
      ? setTimeout(() => setIsServerWaking(true), 2500)
      : null;

    try {
      const res = await fetch(getApiUrl(`/api/models${qs}`));
      if (wakeTimer) clearTimeout(wakeTimer);
      setIsServerWaking(false);

      if (res.ok && isJsonResponse(res)) {
        applyModelsData((await res.json()) as ModelCatalogResponse);
        return;
      }
      if (externalConfigured && (await verifySameOriginBackend())) {
        const retryRes = await fetch(getApiUrl(`/api/models${qs}`));
        if (retryRes.ok && isJsonResponse(retryRes)) {
          applyModelsData((await retryRes.json()) as ModelCatalogResponse);
          return;
        }
      }
      if (res.status === 404 || res.status === 405 || (res.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
        setBackendUnavailable(true);
      }
    } catch {
      if (wakeTimer) clearTimeout(wakeTimer);
      setIsServerWaking(false);
      if (externalConfigured && (await verifySameOriginBackend())) {
        try {
          const retryRes = await fetch(getApiUrl(`/api/models${qs}`));
          if (retryRes.ok && isJsonResponse(retryRes)) {
            applyModelsData((await retryRes.json()) as ModelCatalogResponse);
            return;
          }
        } catch {
          // ignore
        }
      }
    }
  }, [settings.freeModelsOnly]);

  useEffect(() => {
    fetchModelCatalogue();
  }, [fetchModelCatalogue]);

  const handleSessionExpired = useCallback(() => {
    setCurrentUser(null);
    setAuthToken(null);
    authTokenRef.current = null;
  }, []);

  const handleUserUpdated = useCallback((user: AuthUser) => {
    setCurrentUser(user);
  }, []);

  useEffect(() => {
    // Clean up any legacy client-side auth storage entries and restore session via HttpOnly cookie if active
    try {
      localStorage.removeItem('camellia_auth_token');
      localStorage.removeItem('camellia_auth_user');
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch(getApiUrl('/api/auth/me'), {
      credentials: 'include',
    })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          handleSessionExpired();
          return;
        }
        if (res.ok && isJsonResponse(res)) {
          const data = await res.json();
          if (data?.success && data?.user) {
            handleUserUpdated(data.user);
          }
        }
      })
      .catch(() => {
        // Offline or backend unavailable; ignore cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [handleSessionExpired, handleUserUpdated]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.warn('Failed to save sessions to localStorage:', e);
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save settings to localStorage:', e);
    }
  }, [settings]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const activeMessages = activeSession ? activeSession.messages : [];

  const handleToggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
      themePreferenceSet: true
    }));
  };

  const handleToggle3DView = () => {
    setSettings((prev) => ({
      ...prev,
      threeDView: !prev.threeDView
    }));
  };

  const handleToggleWebSearch = () => {
    setSettings((prev) => ({
      ...prev,
      webSearchEnabled: !prev.webSearchEnabled
    }));
  };

  const handleToggleFreeOnly = () => {
    if (enforceFreeModelsOnly) return;
    setSettings((prev) => ({
      ...prev,
      freeModelsOnly: !prev.freeModelsOnly
    }));
  };

  const handleStopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== activeSessionId) return s;
        return {
          ...s,
          messages: s.messages.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
        };
      })
    );
  };

  const handleNewChat = () => {
    if (isStreaming) {
      handleStopStreaming();
    }
    const approvedIds = catalogModels.length > 0 ? catalogModels.map((m) => m.id) : undefined;
    const initialModel = normalizeModelId(settings.model, approvedIds, catalogDefaultModelId);
    const newSession = createInitialSession(initialModel);
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    trackAnalyticsEvent('new_chat_started', { mode: settings.mode, model: initialModel });
  };

  const handleNewChatRef = useRef(handleNewChat);
  handleNewChatRef.current = handleNewChat;

  // Global keyboard shortcuts:
  // Ctrl/Cmd+K -> focus chat search (opening sidebar if needed)
  // Ctrl/Cmd+Shift+O -> New chat
  // Escape -> close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSidebarOpen(true);
        requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleNewChatRef.current();
      } else if (e.key === 'Escape') {
        setIsSettingsOpen(false);
        setIsAuthModalOpen(false);
        setIsAdminModelsOpen(false);
        setIsSponsorsOpen(false);
        setLegalModalState((prev) => ({ ...prev, open: false }));
        setPendingPaidRequest(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createInitialSession(settings.model);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleRenameSession = (id: string, newTitle: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: newTitle, updatedAt: new Date().toISOString() } : s))
    );
  };

  const handleTogglePinSession = (id: string) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s))
    );
  };

  const handleClearAllSessions = () => {
    if (isStreaming) {
      handleStopStreaming();
    }
    const fresh = createInitialSession(settings.model);
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify([fresh]));
      localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, fresh.id);
    } catch {
      // ignore storage errors
    }
  };

  const generateShortTitle = (text: string, attachments: MessageAttachment[]): string => {
    const clean = text.replace(/https?:\/\/\S+/g, '').replace(/^[#*>\-\s]+/, '').trim();
    if (!clean && attachments.length > 0) {
      return attachments[0].name.slice(0, 32);
    }
    if (clean.length <= 36) return clean || 'New conversation';
    const words = clean.split(/\s+/);
    let title = '';
    for (const w of words) {
      if ((title + ' ' + w).trim().length > 34) break;
      title = (title + ' ' + w).trim();
    }
    return title ? `${title}...` : clean.slice(0, 34) + '...';
  };

  const syncChatsToServer = async (overrideSessions?: ChatSession[]): Promise<boolean> => {
    const token = authTokenRef.current;
    const listToSync = overrideSessions || sessionsRef.current;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'CamelliaAI',
      };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(getApiUrl('/api/auth/sync-data'), {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          savedChats: listToSync.slice(0, 30).map((s) => ({
            id: s.id.slice(0, 128),
            title: (s.title || 'New conversation').slice(0, 200),
            createdAt: s.createdAt.slice(0, 64),
            updatedAt: s.updatedAt.slice(0, 64),
            model: s.model ? s.model.slice(0, 160) : undefined,
            pinned: Boolean(s.pinned),
            messages: s.messages
              .filter((m) => !m.isStreaming)
              .slice(-150)
              .map((m) => ({
                id: m.id.slice(0, 128),
                role: m.role,
                text: (m.text || '').slice(0, 64000),
                timestamp: m.timestamp.slice(0, 64),
                sources: m.sources?.slice(0, 30).map((src) => ({
                  index: src.index,
                  title: (src.title || '').slice(0, 300),
                  uri: (src.uri || '').slice(0, 2048),
                  domain: (src.domain || '').slice(0, 255),
                  ...(src.snippet ? { snippet: src.snippet.slice(0, 1000) } : {}),
                })),
                searchQueries: m.searchQueries?.slice(0, 20).map((q) => q.slice(0, 300)),
                modelUsed: m.modelUsed ? m.modelUsed.slice(0, 160) : undefined,
                modelIdUsed: m.modelIdUsed ? m.modelIdUsed.slice(0, 160) : undefined,
                providerUsed: m.providerUsed,
                switchedFrom: m.switchedFrom ? m.switchedFrom.slice(0, 160) : undefined,
                feedback: m.feedback === 'up' || m.feedback === 'down' ? m.feedback : undefined,
              })),
          })),
          chatSessionCount: Math.min(10000, listToSync.length),
          themePreference: settings.theme,
        }),
      });
      if (res.status === 401) {
        handleSessionExpired();
        return false;
      }
      if (res.ok && isJsonResponse(res)) {
        const data = await res.json();
        if (data?.user) {
          handleUserUpdated(data.user);
        }
        return true;
      }
      return res.ok;
    } catch {
      return false;
    }
  };

  const handleRestoreChatsFromServer = (serverChats: ChatSession[]) => {
    if (!Array.isArray(serverChats) || serverChats.length === 0) return;
    const sanitizedServerChats = sanitizeRestoredSessions(serverChats);
    setSessions((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const merged = [...prev];
      for (const sc of sanitizedServerChats) {
        if (!existingIds.has(sc.id)) {
          merged.push(sc);
        }
      }
      merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      return merged;
    });
  };

  const handleMessageFeedback = (messageId: string, feedback: 'up' | 'down' | null) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== activeSessionId) return s;
        return {
          ...s,
          messages: s.messages.map((m) => (m.id === messageId ? { ...m, feedback } : m))
        };
      })
    );
  };

  const handleFillComposer = (prompt: string) => {
    setDraftPrompt({ text: prompt, key: Date.now() });
  };

  const handleSendMessage = async (
    text: string,
    attachments: MessageAttachment[] = [],
    overrideBaseMessages?: ChatMessage[],
    explicitPaidConfirm = false
  ) => {
    const selectedModelEntry = catalogModels.find((m) => m.id === settings.model);
    if (
      selectedModelEntry &&
      selectedModelEntry.pricingTier !== 'free' &&
      !explicitPaidConfirm &&
      !confirmedPaidModelsRef.current.includes(selectedModelEntry.id)
    ) {
      setPendingPaidRequest({
        text,
        attachments,
        overrideBaseMessages,
        modelItem: selectedModelEntry
      });
      return;
    }

    if (isStreaming) {
      handleStopStreaming();
    }

    const baseMessages = overrideBaseMessages !== undefined ? overrideBaseMessages : activeMessages;
    const targetSessionId = activeSession?.id || activeSessionId;

    const userMsgId = generateUniqueId('msg');
    const assistantMsgId = generateUniqueId('asst');

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text,
      attachments,
      timestamp: new Date().toISOString()
    };

    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      isStreaming: true,
      timestamp: new Date().toISOString()
    };

    const updatedMessages = [...baseMessages, userMessage, assistantPlaceholder];
    const isFirstMessage = baseMessages.length === 0;
    const newTitle = isFirstMessage
      ? generateShortTitle(text, attachments)
      : (activeSession?.title || 'New conversation');

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== targetSessionId) return s;
        return {
          ...s,
          title: newTitle,
          messages: updatedMessages,
          updatedAt: new Date().toISOString()
        };
      })
    );

    const requestController = new AbortController();
    setIsStreaming(true);
    abortControllerRef.current = requestController;
    trackAnalyticsEvent('chat_message_sent', {
      mode: settings.mode,
      model: settings.model,
      web_search: settings.webSearchEnabled,
      attachments_count: attachments.length,
    });

    const validHistory = baseMessages.filter(
      (m) => !m.error && (m.text.trim() || (m.attachments && m.attachments.length > 0))
    );
    const historyPayload = validHistory.map((m, idx) => {
      const keepBinary = idx >= validHistory.length - 4;
      return {
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          type: a.type,
          data: keepBinary ? a.data : undefined,
          textContent: a.textContent
        }))
      };
    });

    const externalConfigured = Boolean(getApiBaseUrl());
    const wakeTimer = externalConfigured
      ? setTimeout(() => setIsServerWaking(true), 2500)
      : null;

    try {
      const response = await fetch(getApiUrl('/api/chat/stream'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: requestController.signal,
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          model: settings.model,
          mode: settings.mode,
          freeOnly: settings.freeModelsOnly || enforceFreeModelsOnly,
          confirmPaidModel:
            explicitPaidConfirm || confirmedPaidModelsRef.current.includes(settings.model),
          thinkingLevel: settings.thinkingLevel,
          webSearchEnabled: settings.webSearchEnabled,
          systemInstruction: settings.systemInstruction,
          language: settings.language,
          attachments: attachments.map((a) => ({
            name: a.name,
            type: a.type,
            data: a.data,
            textContent: a.textContent
          }))
        })
      });

      if (wakeTimer) clearTimeout(wakeTimer);
      setIsServerWaking(false);

      const responseType = (response.headers.get('content-type') || '').toLowerCase();
      if (!response.ok) {
        let serverError = `HTTP ${response.status}: Failed to connect to chat stream`;
        if (isJsonResponse(response)) {
          try {
            const errJson = await response.json();
            if (response.status === 409 && errJson?.requiresPaidConfirmation) {
              const previousTitle = activeSession?.title || 'New conversation';
              setSessions((prev) =>
                prev.map((s) =>
                  s.id !== targetSessionId
                    ? s
                    : { ...s, title: previousTitle, messages: baseMessages }
                )
              );
              const matchedModel: ModelCatalogItem =
                errJson.model ||
                selectedModelEntry || {
                  id: settings.model,
                  provider: settings.model.startsWith('claude')
                    ? 'anthropic'
                    : settings.model.includes('/')
                      ? 'openrouter'
                      : 'gemini',
                  name: settings.model,
                  tag: 'Paid / Unverified',
                  description: errJson.error || 'Explicit confirmation is required before sending.',
                  pricingTier: 'unverified',
                  pricingNote: 'Paid or price not verified',
                  capabilities: { streaming: true },
                  providerConfigured: true,
                };
              fetchModelCatalogue();
              setPendingPaidRequest({
                text,
                attachments,
                overrideBaseMessages,
                modelItem: matchedModel,
              });
              return;
            }
            if (errJson?.error) serverError = errJson.error;
          } catch {
            // keep generic HTTP message
          }
        } else if (response.status === 404 || response.status === 405) {
          setBackendUnavailable(true);
          serverError = 'Chat backend is unavailable on static hosting. Open Settings to configure your Render/Express Backend URL.';
        }
        throw new Error(serverError);
      }

      if (responseType.includes('text/html')) {
        setBackendUnavailable(true);
        throw new Error('Chat backend is unavailable on static hosting. Open Settings to configure your Render/Express Backend URL.');
      }
      setBackendUnavailable(false);

      if (!response.body) {
        throw new Error('Response stream is unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let streamedText = '';
      let collectedSources: any[] = [];
      let collectedQueries: string[] = [];
      let resolvedModelUsed: string | undefined;
      let resolvedModelIdUsed: string | undefined;
      let resolvedProviderUsed: ModelProvider | undefined;
      let resolvedSwitchedFrom: string | undefined;
      let streamErrorMsg = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const lines = evt.split('\n');
          for (const rawLine of lines) {
            const trimmed = rawLine.trim();
            if (!trimmed.startsWith('data:')) continue;

            let data: any;
            try {
              data = JSON.parse(trimmed.replace(/^data:\s*/, ''));
            } catch {
              continue;
            }

            if (data.text) {
              streamedText += data.text;
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== targetSessionId) return s;
                  return {
                    ...s,
                    messages: s.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, text: streamedText } : m
                    )
                  };
                })
              );
            }

            if (data.done) {
              if (Array.isArray(data.sources)) collectedSources = data.sources;
              if (Array.isArray(data.searchQueries)) collectedQueries = data.searchQueries;
              if (typeof data.modelUsed === 'string') resolvedModelUsed = data.modelUsed;
              if (typeof data.modelIdUsed === 'string') resolvedModelIdUsed = data.modelIdUsed;
              if (typeof data.switchedFrom === 'string') resolvedSwitchedFrom = data.switchedFrom;
              if (typeof data.providerUsed === 'string') {
                resolvedProviderUsed = data.providerUsed as ModelProvider;
              }
            }

            if (data.error) {
              streamErrorMsg = data.error;
            }
          }
        }
      }

      if (streamErrorMsg) {
        throw new Error(streamErrorMsg);
      }

      const nowIso = new Date().toISOString();
      const applyFinalizedMessage = (list: ChatSession[]): ChatSession[] =>
        list.map((s) => {
          if (s.id !== targetSessionId) return s;
          return {
            ...s,
            messages: s.messages.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: streamedText,
                    isStreaming: false,
                    modelUsed: resolvedModelUsed,
                    modelIdUsed: resolvedModelIdUsed,
                    providerUsed: resolvedProviderUsed,
                    switchedFrom: resolvedSwitchedFrom,
                    sources: collectedSources.length > 0 ? collectedSources : undefined,
                    searchQueries: collectedQueries.length > 0 ? collectedQueries : undefined,
                  }
                : m
            ),
            updatedAt: nowIso,
          };
        });

      const finalizedSessions = applyFinalizedMessage(sessionsRef.current);
      sessionsRef.current = finalizedSessions;
      setSessions((prev) => applyFinalizedMessage(prev));

      if (currentUser && finalizedSessions.length > 0) {
        void syncChatsToServer(finalizedSessions);
      }
    } catch (err: any) {
      if (wakeTimer) clearTimeout(wakeTimer);
      setIsServerWaking(false);

      if (err.name === 'AbortError') {
        // User intentionally stopped generation
      } else {
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        const readableErr = isOffline
          ? 'You appear to be offline. Reconnect to send messages.'
          : err?.message || 'An error occurred while generating the response. Please retry.';
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== targetSessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      isStreaming: false,
                      error: true,
                      errorText: readableErr
                    }
                  : m
              )
            };
          })
        );
      }
    } finally {
      if (wakeTimer) clearTimeout(wakeTimer);
      setIsServerWaking(false);
      if (abortControllerRef.current === requestController) {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    }
  };

  const handleRegenerate = () => {
    if (activeMessages.length < 2) return;

    let lastUserIndex = -1;
    for (let i = activeMessages.length - 1; i >= 0; i--) {
      if (activeMessages[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }

    if (lastUserIndex === -1) return;

    const userMsg = activeMessages[lastUserIndex];
    const pruned = activeMessages.slice(0, lastUserIndex);

    handleSendMessage(userMsg.text, userMsg.attachments || [], pruned);
  };

  const handleEditMessage = (id: string, newText: string) => {
    const targetIndex = activeMessages.findIndex((m) => m.id === id);
    if (targetIndex === -1) return;

    const oldMsg = activeMessages[targetIndex];
    const pruned = activeMessages.slice(0, targetIndex);

    handleSendMessage(newText, oldMsg.attachments || [], pruned);
  };

  const handleRetry = () => {
    handleRegenerate();
  };

  const handleAuthSuccess = (user: AuthUser, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    authTokenRef.current = token;
  };

  const handleLogout = () => {
    const token = authTokenRef.current;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'CamelliaAI',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(getApiUrl('/api/auth/logout'), {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(token ? { token } : {})
    }).catch(() => {});

    setCurrentUser(null);
    setAuthToken(null);
    authTokenRef.current = null;
  };

  return (
    <div className="flex h-screen h-[100dvh] w-full overflow-hidden bg-[var(--bg)] text-[var(--text)] font-sans">
      <Sidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          if (window.innerWidth < 768) {
            setIsSidebarOpen(false);
          }
        }}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onTogglePinSession={handleTogglePinSession}
        onClearAllSessions={handleClearAllSessions}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        currentUser={currentUser}
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        is3DView={Boolean(settings.threeDView)}
        onToggle3DView={handleToggle3DView}
        onOpenSponsors={() => setIsSponsorsOpen(true)}
        onOpenLegal={(tab = 'privacy') => setLegalModalState({ open: true, tab })}
        searchInputRef={searchInputRef}
      />

      <ChatWindow
        activeSession={activeSession}
        messages={activeMessages}
        isStreaming={isStreaming}
        onSendMessage={(text, atts) => handleSendMessage(text, atts)}
        onStopStreaming={handleStopStreaming}
        onRegenerate={handleRegenerate}
        onEditMessage={handleEditMessage}
        onRetry={handleRetry}
        onFeedback={handleMessageFeedback}
        onFillComposer={handleFillComposer}
        draftPrompt={draftPrompt}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        models={catalogModels}
        currentModel={settings.model}
        currentPreset={settings.modelPreset}
        onSelectModel={(model, preset) =>
          setSettings((prev) => ({
            ...prev,
            model,
            modelPreset: preset || prev.modelPreset
          }))
        }
        currentMode={settings.mode}
        onSelectMode={(mode: AssistantMode) =>
          setSettings((prev) => ({ ...prev, mode }))
        }
        freeOnly={settings.freeModelsOnly}
        enforceFreeModelsOnly={enforceFreeModelsOnly}
        onToggleFreeOnly={handleToggleFreeOnly}
        webSearchEnabled={settings.webSearchEnabled}
        onToggleWebSearch={handleToggleWebSearch}
        language={settings.language}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAdminModels={
          currentUser?.role === 'admin' ? () => setIsAdminModelsOpen(true) : undefined
        }
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        is3DView={Boolean(settings.threeDView)}
        onOpenSponsors={() => setIsSponsorsOpen(true)}
        backendUnavailable={backendUnavailable}
        isServerWaking={isServerWaking}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        enforceFreeModelsOnly={enforceFreeModelsOnly}
        onSaveSettings={(newSettings) => setSettings(newSettings)}
        onBackendUrlUpdated={() => {
          setBackendUnavailable(false);
          fetchModelCatalogue();
        }}
        is3DView={Boolean(settings.threeDView)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        authToken={authToken}
        onAuthSuccess={handleAuthSuccess}
        onUserUpdated={handleUserUpdated}
        onSessionExpired={handleSessionExpired}
        onLogout={handleLogout}
        onSyncChatsToServer={() => syncChatsToServer()}
        onRestoreChatsFromServer={handleRestoreChatsFromServer}
        onOpenAdminModels={
          currentUser?.role === 'admin' ? () => setIsAdminModelsOpen(true) : undefined
        }
        is3DView={Boolean(settings.threeDView)}
      />

      <AdminModelsModal
        isOpen={isAdminModelsOpen}
        onClose={() => setIsAdminModelsOpen(false)}
        onCatalogueUpdated={fetchModelCatalogue}
        authToken={authToken}
        is3DView={Boolean(settings.threeDView)}
      />

      <SponsorsModal
        isOpen={isSponsorsOpen}
        onClose={() => setIsSponsorsOpen(false)}
        is3DView={Boolean(settings.threeDView)}
      />

      <LegalModal
        isOpen={legalModalState.open}
        initialTab={legalModalState.tab}
        onClose={() => setLegalModalState((prev) => ({ ...prev, open: false }))}
        is3DView={Boolean(settings.threeDView)}
      />

      <PaidModelConfirmModal
        isOpen={Boolean(pendingPaidRequest)}
        model={pendingPaidRequest?.modelItem || null}
        is3DView={Boolean(settings.threeDView)}
        onCancel={() => setPendingPaidRequest(null)}
        onSwitchToFree={
          catalogModels.some((m) => m.pricingTier === 'free')
            ? () => {
                const freeModel = catalogModels.find((m) => m.pricingTier === 'free');
                if (freeModel) {
                  setSettings((prev) => ({ ...prev, model: freeModel.id }));
                }
                setPendingPaidRequest(null);
              }
            : undefined
        }
        onConfirm={() => {
          if (!pendingPaidRequest) return;
          const req = pendingPaidRequest;
          const next = Array.from(new Set([...confirmedPaidModels, req.modelItem.id]));
          confirmedPaidModelsRef.current = next;
          setConfirmedPaidModels(next);
          setPendingPaidRequest(null);
          handleSendMessage(req.text, req.attachments, req.overrideBaseMessages, true);
        }}
      />
    </div>
  );
}

export default App;
