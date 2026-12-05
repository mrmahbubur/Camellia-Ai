declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsEventParams = Record<string, string | number | boolean | undefined>;

/**
 * Emits non-PII product interaction events to Google Tag Manager / Google Analytics
 * via gtag() when configured, without failing if analytics is blocked or offline.
 */
export function trackAnalyticsEvent(eventName: string, params?: AnalyticsEventParams): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) {
          cleanParams[k] = v;
        }
      }
    }

    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, cleanParams);
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...cleanParams });
    }
  } catch {
    // Ignore analytics errors if blocked by browser privacy extensions
  }
}
