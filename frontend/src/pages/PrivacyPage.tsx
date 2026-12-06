import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

export function PrivacyPage() {
  usePageMeta(
    'Privacy Policy | Isekai Tracker',
    'How Isekai Tracker handles your Google Fit activity data, OAuth tokens, and account privacy.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="rpg-panel rpg-ornament p-6 md:p-10 space-y-6">
        <div className="border-b pb-4" style={{ borderColor: 'var(--rpg-border)' }}>
          <h1 className="font-rpg text-2xl md:text-3xl font-bold rpg-accent-text tracking-wide">
            Privacy Policy
          </h1>
          <p className="text-xs rpg-muted mt-1" style={{ fontFamily: 'var(--font-mono)' }}>
            Last Updated: December 2026 · Isekai Tracker (isekai-tracker.up.railway.app)
          </p>
        </div>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">1. Information We Collect</h2>
          <p className="rpg-muted">
            When you create an account on Isekai Tracker, we store your username and hashed password.
            If you choose to connect your Google Account via Google OAuth 2.0, we request read-only
            access to:
          </p>
          <ul className="list-disc pl-6 rpg-muted space-y-1">
            <li>
              <strong className="rpg-heading">Google Fit Activity Data</strong> (
              <code>fitness.activity.read</code>): Your daily step count for the past 24 hours.
            </li>
            <li>
              <strong className="rpg-heading">Email Address</strong> (<code>userinfo.email</code>,{' '}
              <code>openid</code>): Used solely to link and identify your connected Google Fit
              account.
            </li>
          </ul>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">2. How We Use Your Data</h2>
          <p className="rpg-muted">
            Your step count is used exclusively to power in-app RPG progression: calculating
            experience points (EXP), hero levels, item drops, and generating your daily adventure
            chronicle. We do not sell, rent, or share your Google user data with third-party
            advertisers or data brokers.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">
            3. Google API Services User Data Policy (Limited Use)
          </h2>
          <p className="rpg-muted">
            Isekai Tracker&apos;s use and transfer to any other app of information received from
            Google APIs will adhere to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className="rpg-accent-text underline"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">4. Data Storage &amp; Security</h2>
          <p className="rpg-muted">
            OAuth access and refresh tokens are encrypted at rest using symmetric Fernet encryption
            before being stored in our database. All production traffic is served over HTTPS.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-rpg text-base font-bold rpg-heading">
            5. Revoking Access &amp; Data Deletion
          </h2>
          <p className="rpg-muted">
            You can disconnect Google Fit at any time using the{' '}
            <strong className="rpg-heading">Sever Connection</strong> button on your Dashboard,
            which immediately deletes your stored OAuth tokens from our database. You may also revoke
            access from your{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noreferrer"
              className="rpg-accent-text underline"
            >
              Google Account Permissions
            </a>{' '}
            page. For account deletion requests, contact{' '}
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
