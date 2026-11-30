import { Link } from 'react-router';
import { PORTFOLIO_CONTENT } from '@/data/portfolio';
import { useExperienceStore } from '@/state/useExperienceStore';

export function HomePage() {
  const resetExperience = useExperienceStore((state) => state.resetExperience);
  const dispatchEvent = useExperienceStore((state) => state.dispatchEvent);

  const handleEnterWorld = () => {
    resetExperience(true);
    dispatchEvent('START_WALK', { force: true });
  };

  return (
    <section aria-labelledby="home-heading" className="space-y-8">
      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6 sm:p-10">
        <p className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
          Accessible Portfolio Overview
        </p>
        <h1 id="home-heading" className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          {PORTFOLIO_CONTENT.ownerName}
        </h1>
        <p className="mt-1 text-lg font-medium text-[var(--color-accent)]">
          {PORTFOLIO_CONTENT.roleTitle}
        </p>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {PORTFOLIO_CONTENT.tagline}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {PORTFOLIO_CONTENT.navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] transition hover:bg-[var(--color-bg-muted)]"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/"
            onClick={handleEnterWorld}
            className="rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent-contrast)] transition hover:opacity-90"
          >
            Return to World
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PORTFOLIO_CONTENT.navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className="group rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5 transition hover:border-[var(--color-accent)]"
          >
            <h2 className="text-base font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent)]">
              {item.label}
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{item.summary}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
