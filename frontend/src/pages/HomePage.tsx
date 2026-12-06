import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

export function HomePage() {
  usePageMeta(
    'Isekai Tracker — Turn Real-World Steps Into an RPG Adventure',
    'Walk every day with Google Fit to level up your fantasy hero, discover loot drops, unlock new realms, and generate AI-illustrated chronicles.'
  );

  return (
    <div className="flex flex-col items-center justify-center min-h-[78vh] px-4 py-12 text-center relative z-10">
      <div className="mb-6">
        <span
          className="text-7xl md:text-8xl"
          style={{ filter: 'drop-shadow(0 0 20px var(--rpg-glow))' }}
          aria-hidden="true"
        >
          ⚔️
        </span>
      </div>
      <h1
        className="font-rpg text-4xl sm:text-5xl md:text-6xl font-bold mb-5 tracking-wide rpg-accent-text"
        style={{ textShadow: '0 0 30px var(--rpg-glow)' }}
      >
        Isekai Tracker
      </h1>
      <p className="text-base sm:text-lg md:text-xl rpg-muted max-w-2xl mb-10 leading-relaxed">
        Your real-world steps fuel your fantasy adventure. Walk every day to level up, unlock new
        regions, and generate AI-driven chronicles of your epic journey.
      </p>
      {/* Single Clear Primary CTA */}
      <div className="flex flex-col items-center gap-4">
        <Link
          to="/register"
          className="rpg-btn px-8 py-4 bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/50 text-white text-base tracking-widest font-rpg"
          style={{ boxShadow: '0 4px 25px rgba(99,102,241,0.3)' }}
        >
          Begin Your Legacy
        </Link>
        <p className="text-xs rpg-muted">
          Already registered at the Guild?{' '}
          <Link to="/login" className="rpg-accent-text font-bold underline">
            Return to Stronghold
          </Link>
        </p>
      </div>
    </div>
  );
}
