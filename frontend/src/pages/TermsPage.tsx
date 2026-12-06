import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

export function TermsPage() {
  usePageMeta(
    'Terms of Service | Isekai Tracker',
    'Terms and conditions governing use of the Isekai Tracker fitness RPG application.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="rpg-panel rpg-ornament p-6 md:p-10 space-y-6">
        <div className="border-b pb-4" style={{ borderColor: 'var(--rpg-border)' }}>
          <h1 className="font-rpg text-2xl md:text-3xl font-bold rpg-accent-text tracking-wide">
            Terms of Service
          </h1>
          <p className="text-xs rpg-muted mt-1" style={{ fontFamily: 'var(--font-mono)' }}>
            Last Updated: December 2026 · Isekai Tracker (isekai-tracker.up.railway.app)
          </p>
        </div>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">1. Acceptance of Terms</h2>
          <p className="rpg-muted">
            By accessing or using Isekai Tracker, you agree to be bound by these Terms of Service
            and our{' '}
            <Link to="/privacy" className="rpg-accent-text underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">2. Description of Service</h2>
          <p className="rpg-muted">
            Isekai Tracker is a gamified fitness companion that converts daily step counts synced
            from Google Fit into fantasy RPG progression, virtual items, and AI-generated adventure
            chronicles.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">3. Health &amp; Fitness Disclaimer</h2>
          <p className="rpg-muted">
            Isekai Tracker is provided for entertainment and motivational purposes only and does not
            provide medical advice. Consult a qualified professional before starting any new
            exercise program.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">4. User Accounts</h2>
          <p className="rpg-muted">
            You are responsible for maintaining the confidentiality of your account credentials and
            for all activity under your account. We reserve the right to suspend accounts that abuse
            or attempt to exploit the service.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">5. Contact</h2>
          <p className="rpg-muted">
            Questions regarding these terms may be sent to{' '}
            <a href="mailto:barnwalkaushik@gmail.com" className="rpg-accent-text underline">
              barnwalkaushik@gmail.com
            </a>
            .
          </p>
        </section>
        <div className="pt-4 border-t" style={{ borderColor: 'var(--rpg-border)' }}>
          <Link to="/" className="rpg-btn rpg-panel px-4 py-2 text-xs rpg-accent-text">
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
