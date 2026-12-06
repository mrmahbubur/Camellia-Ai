import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowUp,
  Square,
  Paperclip,
  Mic,
  MicOff,
  X,
  FileText,
  Globe,
  Loader2
} from 'lucide-react';
import { MessageAttachment } from '../types/chat';
import { processUploadedFile } from '../utils/documentParser';
import { SPONSOR_LINKS } from '../data/sponsors';
import { getInitialSponsorIndex, trackAdImpression, trackAdClick } from '../utils/ads';

interface ComposerProps {
  onSendMessage: (text: string, attachments: MessageAttachment[]) => void;
  isStreaming: boolean;
  onStopStreaming: () => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  language?: 'auto' | 'en' | 'bn';
  placeholder?: string;
  disabled?: boolean;
  is3DView?: boolean;
  onOpenSponsors?: () => void;
  draftPrompt?: { text: string; key: number } | null;
}

export const Composer: React.FC<ComposerProps> = ({
  onSendMessage,
  isStreaming,
  onStopStreaming,
  webSearchEnabled,
  onToggleWebSearch,
  language = 'auto',
  placeholder = 'Message Camellia AI...',
  disabled = false,
  is3DView = false,
  onOpenSponsors,
  draftPrompt
}) => {
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isExtractingFiles, setIsExtractingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [composerSponsorIdx, setComposerSponsorIdx] = useState(() =>
    getInitialSponsorIndex(SPONSOR_LINKS.length)
  );
  const [isSponsorPaused, setIsSponsorPaused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const activeComposerSponsor = SPONSOR_LINKS[composerSponsorIdx % SPONSOR_LINKS.length];

  useEffect(() => {
    if (isSponsorPaused) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setComposerSponsorIdx((prev) => (prev + 1) % SPONSOR_LINKS.length);
      }
    }, 35000);
    return () => window.clearInterval(interval);
  }, [isSponsorPaused]);

  useEffect(() => {
    if (activeComposerSponsor) {
      trackAdImpression(activeComposerSponsor, 'composer_bar');
    }
  }, [activeComposerSponsor]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 4000);
  };

  useEffect(() => {
    if (draftPrompt && draftPrompt.text) {
      setInputText(draftPrompt.text);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const len = draftPrompt.text.length;
          textareaRef.current.setSelectionRange(len, len);
        }
      });
    }
  }, [draftPrompt]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [inputText]);

  useEffect(() => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (SpeechRecognition) {
      setVoiceSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript;
          }
        }
        if (transcript.trim()) {
          setInputText((prev) => (prev ? `${prev.trimEnd()} ${transcript.trim()}` : transcript.trim()));
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } else {
      setVoiceSupported(false);
    }

    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [language]);

  const toggleVoice = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.lang = language === 'bn' ? 'bn-BD' : 'en-US';
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
        showNotice('Could not start microphone dictation. Please check browser permissions.');
      }
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setIsExtractingFiles(true);
    try {
      for (const file of fileArray) {
        try {
          const parsed = await processUploadedFile(file);
          setAttachments((prev) => [...prev, parsed]);
        } catch (err: any) {
          showNotice(err?.message || `Could not attach "${file.name}".`);
        }
      }
    } finally {
      setIsExtractingFiles(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].kind === 'file') {
        const file = items[i].getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      void processFiles(files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if (isStreaming) {
      onStopStreaming();
      return;
    }

    const clean = inputText.trim();
    if ((!clean && attachments.length === 0) || isExtractingFiles) return;

    onSendMessage(clean, attachments);
    setInputText('');
    setAttachments([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const canSend =
    (inputText.trim().length > 0 || attachments.length > 0) &&
    !disabled &&
    !isExtractingFiles;

  return (
    <div
      className="w-full max-w-[760px] mx-auto px-3 sm:px-4 pt-1"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border shadow-sm transition-colors p-2.5 ${
          is3DView
            ? 'bg-[var(--surface)]/96'
            : 'bg-[var(--surface)]/92 backdrop-blur-md'
        } ${
          isDragging
            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
            : 'border-[var(--border)] focus-within:border-[var(--accent)]/60'
        }`}
      >
        {/* Inline status notice banner */}
        {statusNotice && (
          <div className="mb-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss notice"
              className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer ml-2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* File extraction loading notice */}
        {isExtractingFiles && (
          <div className="mb-2 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-[var(--text)] text-xs flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
            <span>Extracting document text in your browser...</span>
          </div>
        )}

        {/* Attachment previews */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2 p-1">
            {attachments.map((att) => {
              const isImage = att.type.startsWith('image/');
              return (
                <div
                  key={att.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs text-[var(--text)] shadow-2xs"
                >
                  {isImage ? (
                    <img
                      src={att.data}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded object-cover shrink-0"
                    />
                  ) : (
                    <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  )}
                  <span className="max-w-[140px] truncate font-medium text-[11.5px]">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                    className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Input Textarea */}
        <textarea
          ref={textareaRef}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={placeholder}
          rows={1}
          disabled={disabled}
          aria-label="Message input"
          className="w-full bg-transparent text-[var(--text)] placeholder-[var(--muted)] text-sm sm:text-[15px] focus:outline-none resize-none px-2 pt-1 pb-1 max-h-48 leading-relaxed"
        />

        {/* Toolbar */}
        <div className="flex items-center justify-between pt-1.5 px-1 gap-2">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,application/pdf,.docx,.txt,.csv,.tsv,.json,.md,.js,.jsx,.ts,.tsx,.py,.html,.css,.sql,.xml,.yaml,.yml"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
              title="Attach image, PDF, DOCX, CSV, or text/code file"
              aria-label="Attach image, PDF, DOCX, CSV, or text file"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoice}
                className={`min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
                  isListening
                    ? 'bg-rose-500/15 text-[var(--accent)] border border-[var(--accent)]/35 animate-pulse'
                    : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                }`}
                title={isListening ? 'Listening... click to stop' : 'Voice input'}
                aria-label={isListening ? 'Stop voice dictation' : 'Voice dictation'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`min-h-11 sm:min-h-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
                webSearchEnabled
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30'
                  : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] border border-transparent'
              }`}
              title={webSearchEnabled ? 'Search the web grounding enabled' : 'Enable web search grounding'}
              aria-pressed={webSearchEnabled}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Search web</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-all shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60"
                title="Stop generating"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                aria-label="Send message"
                className={`min-h-11 min-w-11 sm:min-h-10 sm:min-w-10 flex items-center justify-center rounded-full transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60 ${
                  canSend
                    ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white cursor-pointer'
                    : 'bg-[var(--surface-elevated)] text-[var(--muted)]/50 cursor-not-allowed'
                }`}
                title="Send message (Enter)"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        onMouseEnter={() => setIsSponsorPaused(true)}
        onMouseLeave={() => setIsSponsorPaused(false)}
        onFocus={() => setIsSponsorPaused(true)}
        onBlur={() => setIsSponsorPaused(false)}
        className="text-center mt-2"
      >
        <p className="text-[11px] text-[var(--muted)] select-none flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
          <span>Chats are stored only in your browser · server does not log message contents</span>
          {onOpenSponsors && activeComposerSponsor && (
            <>
              <span aria-hidden="true">·</span>
              <span>Sponsored:</span>
              <a
                href={activeComposerSponsor.url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => trackAdClick(activeComposerSponsor, 'composer_bar')}
                className="font-medium text-[var(--text)] hover:text-[var(--accent)] hover:underline transition-colors"
              >
                {activeComposerSponsor.name}
              </a>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenSponsors}
                className="font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                All ({SPONSOR_LINKS.length})
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
};
