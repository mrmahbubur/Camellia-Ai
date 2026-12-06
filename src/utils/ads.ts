import { SPONSOR_LINKS, SponsorItem } from '../data/sponsors';
import { trackAnalyticsEvent } from './analytics';

export type AdPlacement =
  | 'sidebar_card'
  | 'welcome_featured'
  | 'composer_bar'
  | 'sponsors_directory';

export const LIVE_ADS_CONFIG = {
  mode: 'live' as const,
  testMode: false,
  network: 'Monetag',
  swDomain: '5gvci.com',
  swZoneId: 12103915,
  partnerDirectoryDomain: 'uplcm.com',
  totalActiveSlots: SPONSOR_LINKS.length,
};

export function getInitialSponsorIndex(total: number = SPONSOR_LINKS.length): number {
  if (total <= 1) return 0;
  if (typeof window === 'undefined') return 0;
  return Math.floor(Date.now() / 45000) % total;
}

export function trackAdImpression(sponsor: SponsorItem, placement: AdPlacement): void {
  trackAnalyticsEvent('ad_impression', {
    ad_mode: LIVE_ADS_CONFIG.mode,
    ad_network: LIVE_ADS_CONFIG.network,
    ad_slot: sponsor.slotCode,
    ad_partner: sponsor.name,
    ad_category: sponsor.category,
    ad_placement: placement,
  });
}

export function trackAdClick(sponsor: SponsorItem, placement: AdPlacement): void {
  trackAnalyticsEvent('ad_click', {
    ad_mode: LIVE_ADS_CONFIG.mode,
    ad_network: LIVE_ADS_CONFIG.network,
    ad_slot: sponsor.slotCode,
    ad_partner: sponsor.name,
    ad_category: sponsor.category,
    ad_placement: placement,
  });
}
