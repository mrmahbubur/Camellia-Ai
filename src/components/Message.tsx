import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  Volume2,
  VolumeX,
  Edit3,
  ExternalLink,
  AlertCircle,
  Globe,
  FileText,
  Search,
  ThumbsUp,
  ThumbsDown,
  ArrowRightLeft
} from 'lucide-react';
import { ChatMessage } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';
import { voiceEngine } from '../utils/voiceEngine';
import { CamelliaLogo } from './CamelliaLogo';

interface MessageProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  canEdit?: boolean;
  onRegenerate?: () => void;
  onEditMessage?: (id: string, newText: string) => void;
  onRetry?: () => void;
  onFeedback?: (id: string, feedback: 'up' | 'down' | null) => void;
  is3DView?: boolean;
}

export const Message: React.FC<MessageProps> = ({
  message,
  isLastAssistant,
  canEdit = true,
  onRegenerate,
  onEditMessage,
  onRetry,
  onFeedback,
  is3DView = false
}) => {
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.text);

  const isUser = message.role === 'user';
  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setEditText(message.text);
  }, [message.text]);

  useEffect(() => {
    return () => {
      if (isSpeaking) {
        voiceEngine.stop();
      }
    };
  }, [isSpeaking]);

  const handleCopy = async () => {
    let textToCopy = message.text;
    if (message.sources && message.sources.length > 0) {
      const refs = message.sources.map((s) => `[${s.index}] ${s.title} - ${s.uri}`).join('\n');
      textToCopy += `\n\nSources:\n${refs}`;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = textToCopy;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        // ignore if copy blocked
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleSpeak = () => {
    if (!speechSynthesisSupported) return;
    if (isSpeaking) {
      voiceEngine.stop();
      setIsSpeaking(false);
      return;
    }

    voiceEngine.stop();
    setIsSpeaking(true);

    voiceEngine.speak(message.text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false)
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editText.trim() && onEditMessage) {
      onEditMessage(message.id, editText.trim());
      setIsEditing(false);
    }
  };

  const handleCancelEdit = () => {
    setEditText(message.text);
    setIsEditing(false);
  };

  const handleThumb = (choice: 'up' | 'down') => {
    if (!onFeedback) return;
    const next = message.feedback === choice ? null : choice;
    onFeedback(message.id, next);
  };

  return (
    <article
      className={`animate-message-in group py-4 sm:py-6 px-3 sm:px-6 w-full transition-colors ${
        isUser
          ? is3DView
            ? 'bg-white/45 dark:bg-[#0b0e14]/45'
            : 'bg-transparent'
          : is3DView
            ? 'bg-white/85 dark:bg-[#121620]/84 border-y border-[var(--border)]'
            : 'bg-[var(--surface)]/75 border-y border-[var(--border)]'
      }`}
    >
      <div className="max-w-[760px] mx-auto flex gap-3 sm:gap-4">
        {/* Avatar */}
        <div className="shrink-0 pt-0.5">
          {isUser ? (
            <div className="w-8 h-8 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-xs font-semibold text-[var(--text)]">
              U
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center">
              <CamelliaLogo size={18} />
            </div>
          )}
        </div>

        {/* Message Content Area */}
        <div className="flex-1 min-w-0 space-y-2">
          {/* Role Header */}
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--muted)]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[var(--text)]/80 font-semibold">
                {isUser ? 'You' : 'Camellia AI'}
              </span>
              {!isUser && message.switchedFrom && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-300 font-normal truncate"
                  title={`Switched automatically from ${message.switchedFrom} to ${message.modelUsed || 'fallback model'}`}
                >
                  <ArrowRightLeft className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    Switched model ({message.modelUsed || message.providerUsed})
                  </span>
                </span>
              )}
            </div>

            {isUser && !isEditing && canEdit && onEditMessage && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="min-h-8 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-[var(--text)] transition-opacity text-[11px] flex items-center gap-1 cursor-pointer px-2 py-1 rounded-lg hover:bg-[var(--surface-elevated)]"
                title="Edit message and resend"
                aria-label="Edit message and resend"
              >
                <Edit3 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            )}
          </div>

          {/* Attachments Preview */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1 pb-1">
              {message.attachments.map((att) => {
                const isImage = att.type.startsWith('image/');
                return (
                  <div
                    key={att.id}
                    className="rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-2xs max-w-xs"
                  >
                    {isImage ? (
                      <img
                        src={att.data}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="max-h-48 w-auto object-contain rounded-lg"
                      />
                    ) : (
                      <div className="flex items-center gap-2 p-2.5 text-xs text-[var(--text)]">
                        <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <span className="truncate font-medium">{att.name}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Edit Form for User Message */}
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="w-full bg-[var(--surface)] border border-[var(--accent)] rounded-xl p-3 text-sm text-[var(--text)] focus:outline-none resize-none"
                rows={3}
                autoFocus
              />
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="min-h-10 px-3 py-1.5 rounded-xl text-xs font-medium text-[var(--muted)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-10 px-4 py-1.5 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors cursor-pointer"
                >
                  Save &amp; Resend
                </button>
              </div>
            </form>
          ) : (
            <div className="text-sm sm:text-[15px] leading-relaxed text-[var(--text)] min-w-0">
              {isUser ? (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              ) : (
                <>
                  {message.text && <MarkdownRenderer content={message.text} />}

                  {/* Typing Indicator while waiting for first token (three pulsing dots) */}
                  {message.isStreaming && !message.text && (
                    <div className="flex items-center gap-1.5 py-2.5" aria-label="Camellia AI is thinking">
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse [animation-delay:-0.3s]" />
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse [animation-delay:-0.15s]" />
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                    </div>
                  )}

                  {/* Error State with clear message & Retry */}
                  {message.error && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-200 text-xs flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                        <span>
                          {message.errorText || 'Response generation was interrupted or hit a rate limit.'}
                        </span>
                      </div>
                      {onRetry && (
                        <button
                          type="button"
                          onClick={onRetry}
                          className="min-h-10 px-3.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {/* Cited Sources & Web Queries */}
                  {((message.sources && message.sources.length > 0) || (message.searchQueries && message.searchQueries.length > 0)) && (
                    <div className="mt-4 pt-3 border-t border-[var(--border)] space-y-2.5">
                      {message.searchQueries && message.searchQueries.length > 0 && (
                        <div className="flex items-center gap-2 text-[11px] text-[var(--muted)] flex-wrap">
                          <Search className="w-3 h-3 text-[var(--accent)] shrink-0" />
                          <span>Searched:</span>
                          <span>{message.searchQueries.join(' · ')}</span>
                        </div>
                      )}

                      {message.sources && message.sources.length > 0 && (
                        <>
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                            <Globe className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>Sources ({message.sources.length})</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {message.sources.map((src) => (
                              <a
                                key={`${src.index}-${src.uri}`}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-2.5 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--accent)]/40 text-xs transition-all group/card flex flex-col justify-between"
                              >
                                <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] font-mono truncate">
                                  <span className="font-bold">[{src.index}]</span>
                                  <span className="truncate">{src.domain}</span>
                                  <ExternalLink className="w-2.5 h-2.5 ml-auto text-[var(--muted)] group-hover/card:text-[var(--accent)] shrink-0" />
                                </div>
                                <span className="text-[var(--text)] font-medium line-clamp-1 mt-1">
                                  {src.title}
                                </span>
                              </a>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Assistant Actions Toolbar */}
                  {!message.isStreaming && message.text && (
                    <div className="mt-3 flex flex-wrap items-center gap-1 text-[var(--muted)] pt-1">
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="min-h-9 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] transition-colors cursor-pointer text-xs flex items-center gap-1"
                        title="Copy response (with citations)"
                        aria-label="Copy response"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                            <span className="text-[11px] text-[var(--success)]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span className="text-[11px]">Copy</span>
                          </>
                        )}
                      </button>

                      {speechSynthesisSupported && (
                        <button
                          type="button"
                          onClick={handleToggleSpeak}
                          className={`min-h-9 px-2 py-1.5 rounded-lg transition-colors cursor-pointer text-xs flex items-center gap-1 ${
                            isSpeaking
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                              : 'hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                          }`}
                          title={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                          aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span className="text-[11px]">Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span className="text-[11px]">Listen</span>
                            </>
                          )}
                        </button>
                      )}

                      {isLastAssistant && onRegenerate && (
                        <button
                          type="button"
                          onClick={onRegenerate}
                          className="min-h-9 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] transition-colors cursor-pointer text-xs flex items-center gap-1"
                          title="Regenerate response"
                          aria-label="Regenerate response"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Regenerate</span>
                        </button>
                      )}

                      {onFeedback && (
                        <div className="flex items-center gap-0.5 ml-0.5">
                          <button
                            type="button"
                            onClick={() => handleThumb('up')}
                            aria-label="Helpful reply"
                            aria-pressed={message.feedback === 'up'}
                            title="Helpful reply"
                            className={`min-h-9 min-w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                              message.feedback === 'up'
                                ? 'bg-emerald-500/15 text-[var(--success)]'
                                : 'hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleThumb('down')}
                            aria-label="Needs improvement"
                            aria-pressed={message.feedback === 'down'}
                            title="Needs improvement"
                            className={`min-h-9 min-w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                              message.feedback === 'down'
                                ? 'bg-rose-500/15 text-[var(--danger)]'
                                : 'hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {message.modelUsed && (
                        <span
                          className="ml-auto text-[11px] text-[var(--muted)] font-medium truncate max-w-[180px]"
                          title={message.modelIdUsed || message.modelUsed}
                        >
                          {message.modelUsed}
                          {message.providerUsed ? ` · ${message.providerUsed}` : ''}
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
