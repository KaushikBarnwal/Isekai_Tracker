import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';

interface LayoutProps {
  username: string | null;
  onLogout: () => Promise<void>;
}

const navItems = [
  { to: '/dashboard', label: 'Stronghold', activeClass: 'rpg-accent-text border-2', activeStyle: true },
  { to: '/inventory', label: 'Inventory', activeClass: 'text-emerald-400 border-2 border-emerald-500/40 bg-emerald-500/10', activeStyle: false },
  { to: '/chronicles', label: 'Chronicles', activeClass: 'text-purple-400 border-2 border-purple-500/40 bg-purple-500/10', activeStyle: false },
  { to: '/profile', label: 'Profile', activeClass: 'text-indigo-400 border-2 border-indigo-500/40 bg-indigo-500/10', activeStyle: false },
];

export function Layout({ username, onLogout }: LayoutProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('isekai-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('isekai-theme', theme);
  }, [theme]);
  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="rpg-nav sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex-shrink-0 flex items-center gap-2.5">
              <span className="text-xl">⚔️</span>
              <Link
                to={username ? '/dashboard' : '/'}
                className="font-rpg text-lg font-bold tracking-wide rpg-accent-text hover:brightness-125 transition-all duration-200"
              >
                Isekai Tracker
              </Link>
            </div>
            <div className="hidden md:flex items-center gap-1">
              {username &&
                navItems.map((item) => (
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
              {username && (
                <button
                  onClick={onLogout}
                  className="rpg-btn ml-2 px-3 py-1.5 text-xs text-rose-400 border border-transparent hover:border-rose-500/40 hover:bg-rose-500/10 cursor-pointer"
                >
                  Log Out
                </button>
              )}
              <button
                onClick={toggleTheme}
                className="theme-toggle ml-3"
                title="Toggle Theme"
                aria-label="Toggle dark/light theme"
              >
                <span>{theme === 'dark' ? '🌙' : '☀️'}</span>
              </button>
            </div>
            <div className="md:hidden flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="theme-toggle"
                title="Toggle Theme"
                aria-label="Toggle dark/light theme"
              >
                <span>{theme === 'dark' ? '🌙' : '☀️'}</span>
              </button>
            </div>
          </div>
        </div>
        {username && (
          <div className="md:hidden border-t" style={{ borderColor: 'var(--rpg-border)' }}>
            <div className="px-4 py-2 flex flex-wrap gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rpg-btn px-3 py-1.5 text-xs ${isActive ? item.activeClass : 'rpg-muted'}`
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
                onClick={onLogout}
                className="rpg-btn px-3 py-1.5 text-xs text-rose-400 cursor-pointer"
              >
                Log Out
              </button>
            </div>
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
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs rpg-muted font-rpg tracking-widest uppercase">
          <p>&copy; 2026 The Adventurer&apos;s Guild ◆ Your legend is being recorded</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:underline rpg-accent-text">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:underline rpg-accent-text">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
