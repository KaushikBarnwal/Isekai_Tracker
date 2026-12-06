declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;
let gaInitialized = false;

export function hasAnalyticsConsent(): boolean {
  return localStorage.getItem('isekai-cookie-consent') === 'accepted';
}

export function initAnalytics(): void {
  if (gaInitialized || !GA_MEASUREMENT_ID || !hasAnalyticsConsent()) return;
  gaInitialized = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });
}

export function trackPageView(path: string): void {
  if (!GA_MEASUREMENT_ID || !hasAnalyticsConsent()) return;
  initAnalytics();
  window.gtag?.('event', 'page_view', { page_path: path });
}
