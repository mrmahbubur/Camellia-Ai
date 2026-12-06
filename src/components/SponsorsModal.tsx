import React, { useState, useMemo, useEffect } from 'react';
import { X, ExternalLink, Search, Megaphone } from 'lucide-react';
import {
  SPONSOR_LINKS,
  SPONSOR_CATEGORIES,
  SponsorCategory
} from '../data/sponsors';
import { trackAdClick } from '../utils/ads';
import { trackAnalyticsEvent } from '../utils/analytics';

interface SponsorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  is3DView?: boolean;
}

export const SponsorsModal: React.FC<SponsorsModalProps> = ({
  isOpen,
  onClose,
  is3DView = false
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | SponsorCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSponsors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SPONSOR_LINKS.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.slotCode.includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    trackAnalyticsEvent('sponsors_directory_opened', { total_slots: SPONSOR_LINKS.length });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 ${
        is3DView ? '' : 'backdrop-blur-xs'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sponsors-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl flex flex-col max-h-[88dvh] text-[var(--text)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--border)] shrink-0 bg-[var(--surface-elevated)]/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)] shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="sponsors-modal-title"
                className="text-base sm:text-lg font-bold tracking-tight truncate"
              >
                Sponsors & Partner Links
              </h2>
              <p className="text-xs text-[var(--muted)] truncate">
                Sponsored placements supporting Camellia AI · {SPONSOR_LINKS.length} partner links
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sponsors directory"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter sponsors by topic or partner..."
              aria-label="Filter sponsors"
              className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-2 p-0.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Sponsor categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'All'}
              onClick={() => setSelectedCategory('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === 'All'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/35'
                  : 'bg-[var(--surface-elevated)]/70 text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              All ({SPONSOR_LINKS.length})
            </button>
            {SPONSOR_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === category
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/35'
                    : 'bg-[var(--surface-elevated)]/70 text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Sponsor Cards Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {filteredSponsors.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text)]">
                No matching sponsor links found.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredSponsors.map((sponsor) => (
                <a
                  key={sponsor.id}
                  href={sponsor.url}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() => trackAdClick(sponsor, 'sponsors_directory')}
                  className="group p-4 rounded-xl bg-[var(--bg)] hover:bg-[var(--surface-elevated)]/70 border border-[var(--border)] hover:border-[var(--accent)]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                      <span className="truncate">
                        Sponsored · {sponsor.category}
                      </span>
                      <span className="font-mono tabular-nums shrink-0 text-[var(--muted)]/80">
                        #{sponsor.slotCode}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                      {sponsor.name}
                    </h3>

                    <p className="text-xs text-[var(--muted)] leading-relaxed">
                      {sponsor.tagline}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
                    <span className="font-medium text-[var(--accent)] whitespace-nowrap">
                      {sponsor.ctaLabel}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Footer Disclosure */}
        <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between gap-3 text-[11px] text-[var(--muted)] shrink-0">
          <span>Links open external partner pages in a new tab.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg font-medium text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
