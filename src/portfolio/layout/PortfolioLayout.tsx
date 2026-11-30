import { Link, NavLink, Outlet } from 'react-router';
import { AudioToggle } from '@/components/AudioToggle';
import { PORTFOLIO_CONTENT } from '@/data/portfolio';
import { useExperienceStore } from '@/state/useExperienceStore';
import { cn } from '@/utils/cn';

export function PortfolioLayout() {
  const resetExperience = useExperienceStore((state) => state.resetExperience);
  const dispatchEvent = useExperienceStore((state) => state.dispatchEvent);

  const handleReturnHome = () => {
    resetExperience(true);
    dispatchEvent('START_WALK', { force: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <header className="border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex flex-col">
            <Link
              to="/portfolio"
              className="text-lg font-semibold tracking-tight text-[var(--color-text-primary)]"
            >
              {PORTFOLIO_CONTENT.ownerName}
            </Link>
            <span className="text-xs text-[var(--color-text-secondary)]">
              {PORTFOLIO_CONTENT.roleTitle}
            </span>
          </div>

          <nav
            aria-label="Portfolio navigation"
            className="flex flex-wrap items-center gap-1 sm:gap-2"
          >
            {PORTFOLIO_CONTENT.navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition',
                    isActive
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text-primary)]',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <AudioToggle />
            <Link
              to="/"
              onClick={handleReturnHome}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition hover:bg-[var(--color-bg-muted)]"
            >
              Return to World
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12"
      >
        <Outlet />
      </main>

      <footer className="border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[var(--color-text-secondary)] sm:px-6">
          <span>
            {PORTFOLIO_CONTENT.ownerName} — {PORTFOLIO_CONTENT.roleTitle}
          </span>
          <Link to="/portfolio" className="hover:text-[var(--color-text-primary)]">
            Portfolio Index
          </Link>
        </div>
      </footer>
    </div>
  );
}
