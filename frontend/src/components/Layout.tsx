import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { trackPageView } from '../lib/analytics';
import { CookieConsent } from './CookieConsent';

interface LayoutProps {
  username: string | null;
  onLogout: () => Promise<void>;
}

const navItems = [
  { to: '/dashboard', label: 'Stronghold', activeClass: 'rpg-accent-text border-2', activeStyle: true },
  { to: '/inventory', label: 'Inventory', activeClass: 'text-emerald-400 border-2 border-emerald-500/40 bg-emerald-500/10', activeStyle: false },
  { to: '/chronicles', label: 'Chronicles', activeClass: 'text-purple-400 border-2 border-purple-500/40 bg-purple-500/10', activeStyle: false },
  { to: '/achievements', label: 'Trophies', activeClass: 'rpg-accent-text border-2 border-amber-500/40 bg-amber-500/10', activeStyle: false },
  { to: '/profile', label: 'Profile', activeClass: 'text-indigo-400 border-2 border-indigo-500/40 bg-indigo-500/10', activeStyle: false },
];

export function Layout({ username, onLogout }: LayoutProps) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('isekai-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('isekai-theme', theme);
  }, [theme]);
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden w-full">
      <nav className="rpg-nav sticky top-0 z-50" aria-label="Main navigation">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex-shrink-0 flex items-center gap-2.5 min-w-0">
              <span className="text-xl" aria-hidden="true">⚔️</span>
              <Link
                to={username ? '/dashboard' : '/'}
                onClick={() => setMobileMenuOpen(false)}
                className="font-rpg text-base sm:text-lg font-bold tracking-wide rpg-accent-text hover:brightness-125 transition-all duration-200 truncate"
              >
                Isekai Tracker
              </Link>
            </div>
            <div className="hidden md:flex items-center gap-1">
              {username ? (
                <>
                  {navItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `rpg-btn px-4 py-1.5 text-xs ${
                          isActive
                            ? item.activeClass
                            : 'rpg-muted border border-transparent hover:border-current'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive && item.activeStyle
                          ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                          : undefined
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                  <button
                    type="button"
                    onClick={onLogout}
                    className="rpg-btn ml-2 px-3 py-1.5 text-xs text-rose-400 border border-transparent hover:border-rose-500/40 hover:bg-rose-500/10 cursor-pointer"
                  >
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    className={({ isActive }) =>
                      `rpg-btn px-4 py-1.5 text-xs ${
                        isActive
                          ? 'rpg-accent-text border-2'
                          : 'rpg-muted border border-transparent hover:border-current'
                      }`
                    }
                  >
                    Sign In
                  </NavLink>
                  <NavLink
                    to="/register"
                    className="rpg-btn ml-1 px-4 py-1.5 text-xs bg-gradient-to-br from-indigo-700 to-indigo-900 border border-indigo-400/40 text-white"
                  >
                    Begin Legacy
                  </NavLink>
                </>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                className="theme-toggle ml-3"
                title="Toggle Theme"
                aria-label="Toggle dark/light theme"
              >
                <span aria-hidden="true">{theme === 'dark' ? '🌙' : '☀️'}</span>
              </button>
            </div>
            <div className="md:hidden flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="theme-toggle"
                title="Toggle Theme"
                aria-label="Toggle dark/light theme"
              >
                <span aria-hidden="true">{theme === 'dark' ? '🌙' : '☀️'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="theme-toggle"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="md:hidden border-t px-4 py-3 space-y-1.5" style={{ borderColor: 'var(--rpg-border)', background: 'var(--rpg-nav-bg)' }}>
            {username ? (
              <>
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `rpg-btn block w-full text-left px-3.5 py-2.5 text-xs ${isActive ? item.activeClass : 'rpg-muted'}`
                    }
                    style={({ isActive }) =>
                      isActive && item.activeStyle
                        ? { background: 'var(--rpg-accent-dim)', border: '1px solid var(--rpg-accent)' }
                        : undefined
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void onLogout();
                  }}
                  className="rpg-btn block w-full text-left px-3.5 py-2.5 text-xs text-rose-400 cursor-pointer"
                >
                  Log Out ({username})
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rpg-btn block w-full text-left px-3.5 py-2.5 text-xs rpg-muted"
                >
                  Home
                </NavLink>
                <NavLink
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rpg-btn block w-full text-left px-3.5 py-2.5 text-xs rpg-muted"
                >
                  Sign In
                </NavLink>
                <NavLink
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rpg-btn block w-full text-left px-3.5 py-2.5 text-xs rpg-accent-text"
                >
                  Begin Your Legacy
                </NavLink>
              </>
            )}
          </div>
        )}
      </nav>
      <main className="flex-grow w-full relative">
        <Outlet />
      </main>
      <footer
        className="mt-auto py-6"
        style={{ borderTop: '2px solid var(--rpg-border)', background: 'var(--rpg-surface)' }}
      >
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs rpg-muted font-rpg tracking-widest uppercase text-center sm:text-left">
          <p>&copy; 2026 The Adventurer&apos;s Guild ◆ Your legend is being recorded</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/privacy" className="hover:underline rpg-accent-text">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline rpg-accent-text">
              Terms of Service
            </Link>
            <a href="mailto:barnwalkaushik@gmail.com" className="hover:underline rpg-accent-text">
              Contact Support
            </a>
          </div>
        </div>
      </footer>
      <CookieConsent />
    </div>
  );
}
