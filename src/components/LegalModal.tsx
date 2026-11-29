import React, { useState, useEffect } from 'react';
import { X, Shield, FileText, Mail, Lock } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'contact';

interface LegalModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
  is3DView?: boolean;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  initialTab = 'privacy',
  onClose,
  is3DView = false,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy, Terms of Service, and Contact"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 ${
        is3DView ? '' : 'backdrop-blur-xs'
      }`}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl text-[var(--text)] overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface-elevated)]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">Trust, Privacy &amp; Contact</h2>
              <p className="text-xs text-[var(--muted)]">Camellia AI — Assistant of M R S</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal and contact modal"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-[var(--border)] flex gap-2 bg-[var(--bg)]/40">
          {(
            [
              { id: 'privacy', label: 'Privacy Policy', Icon: Lock },
              { id: 'terms', label: 'Terms of Service', Icon: FileText },
              { id: 'contact', label: 'Contact', Icon: Mail },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === id
                  ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm leading-relaxed text-[var(--text)]/90">
          {activeTab === 'privacy' && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[var(--text)]">Privacy Policy</h3>
              <p>
                Camellia AI is built to keep your conversations under your control. By default, all chat history, pinned conversations, and UI preferences stay locally inside your browser&apos;s storage.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-[var(--muted)]">
                <li>
                  <strong className="text-[var(--text)]">No Server Message Logging:</strong> Prompts, uploaded document text, and AI responses are streamed directly to the selected model provider and are never logged or retained in server logs.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Account &amp; Sync (Optional):</strong> Only if you explicitly create an account and click Back Up Chats or Save Notes are your account credentials (hashed via PBKDF2-SHA512) and encrypted-in-transit sync data stored for cross-device access.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Session Security:</strong> Authenticated sessions use HttpOnly secure cookies and in-memory tokens—never plain credentials in browser local storage.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Third-Party Model Providers:</strong> Requests routed through Google Gemini or OpenRouter are governed by their respective API data-handling policies when web grounding or inference runs.
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[var(--text)]">Terms of Service</h3>
              <p>
                By using Camellia AI, you agree to use the assistant responsibly and lawfully.
              </p>
              <ul className="list-disc pl-5 space-y-2 text-[var(--muted)]">
                <li>
                  <strong className="text-[var(--text)]">Informational Output Only:</strong> AI-generated responses can contain mistakes. Do not rely on Camellia AI as medical, legal, financial, or emergency advice—always verify critical facts with qualified professionals.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Acceptable Use:</strong> Automated scraping, quota abuse, malware generation, or attempts to bypass server rate limits and access controls are prohibited.
                </li>
                <li>
                  <strong className="text-[var(--text)]">Free-Tier Availability:</strong> Public access relies on upstream provider quotas and automatic failover; response speed and uptime may vary during peak usage.
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'contact' && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[var(--text)]">Contact &amp; Support</h3>
              <p>
                Camellia AI is created and maintained by <strong className="text-[var(--text)]">M R S</strong>.
              </p>
              <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-2 text-xs">
                <div>
                  <span className="text-[var(--muted)] block">Project Website</span>
                  <a
                    href="https://mrmahbubur.github.io/Camellia-Ai/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--accent)] hover:underline font-medium"
                  >
                    https://mrmahbubur.github.io/Camellia-Ai/
                  </a>
                </div>
                <div>
                  <span className="text-[var(--muted)] block">Privacy, Security Reports &amp; Account Requests</span>
                  <span className="text-[var(--text)]">
                    Use the GitHub repository issues page for bug reports, security disclosures, or data deletion inquiries.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
