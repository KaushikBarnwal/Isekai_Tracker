import { useState } from 'react';
import { Link } from 'react-router-dom';
import { initAnalytics } from '../lib/analytics';

const CONSENT_KEY = 'isekai-cookie-consent';

export function CookieConsent() {
  const [choice, setChoice] = useState<string | null>(() => localStorage.getItem(CONSENT_KEY));
  if (choice) return null;
  function handleConsent(value: 'accepted' | 'essential') {
    localStorage.setItem(CONSENT_KEY, value);
    setChoice(value);
    if (value === 'accepted') {
      initAnalytics();
    }
  }

  return (
    <aside
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-50 max-w-3xl mx-auto rpg-panel p-4 md:p-5 border-2"
      style={{ borderColor: 'var(--rpg-accent)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-xs leading-relaxed rpg-muted">
          <p className="font-rpg font-bold rpg-heading text-sm mb-1">
            🍪 Guild Provisions &amp; Cookies
          </p>
          <p>
            We use essential session cookies to keep you signed in and protect forms. Optional
            analytics cookies help us improve the realm. Read our{' '}
            <Link to="/privacy" className="rpg-accent-text underline font-semibold">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => handleConsent('essential')}
            className="rpg-btn rpg-panel px-3.5 py-2 text-[11px] rpg-muted hover:brightness-125 cursor-pointer"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => handleConsent('accepted')}
            className="rpg-btn px-4 py-2 text-[11px] bg-gradient-to-br from-indigo-700 to-indigo-900 border border-indigo-400/50 text-white cursor-pointer"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}
