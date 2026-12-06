import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

interface NotFoundPageProps {
  isAuthenticated: boolean;
}

export function NotFoundPage({ isAuthenticated }: NotFoundPageProps) {
  usePageMeta(
    '404 — Page Not Found | Isekai Tracker',
    'The requested page could not be found in the Isekai Tracker realm.'
  );
  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <div className="rpg-panel rpg-ornament p-8 md:p-12">
        <span className="text-6xl mb-4 block" aria-hidden="true">
          🌌
        </span>
        <p className="font-rpg text-xs font-bold uppercase tracking-widest rpg-accent-text mb-2">
          Error 404
        </p>
        <h1 className="font-rpg text-3xl md:text-4xl font-bold rpg-heading mb-4">
          Lost in the Astral Void
        </h1>
        <p className="text-sm rpg-muted max-w-md mx-auto leading-relaxed mb-8">
          The scroll or dungeon gate you are searching for does not exist in this realm.
        </p>
        <Link
          to={isAuthenticated ? '/dashboard' : '/'}
          className="rpg-btn inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/40 text-white text-xs tracking-widest"
        >
          ⚔️ {isAuthenticated ? 'Return to Stronghold' : 'Return Home'}
        </Link>
      </div>
    </div>
  );
}
