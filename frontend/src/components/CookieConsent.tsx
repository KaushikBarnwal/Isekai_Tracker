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
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-40"
    >
      <div
        className="rpg-panel p-4 border-2 shadow-2xl"
        style={{ borderColor: 'var(--rpg-accent)' }}
      >
        <div className="space-y-3">
          <div className="text-xs leading-relaxed rpg-muted">
            <p className="font-rpg font-bold rpg-heading text-sm mb-1">
              🍪 Guild Provisions &amp; Cookies
            </p>
            <p>
              Essential cookies keep you signed in and protect forms. Optional analytics cookies help
              us improve the realm.{' '}
              <Link to="/privacy" className="rpg-accent-text underline font-semibold">
                Privacy Policy
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleConsent('essential')}
              className="rpg-btn rpg-panel px-3 py-1.5 text-[11px] rpg-muted hover:brightness-125 cursor-pointer"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => handleConsent('accepted')}
              className="rpg-btn px-3.5 py-1.5 text-[11px] bg-gradient-to-br from-indigo-700 to-indigo-900 border border-indigo-400/50 text-white cursor-pointer"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
