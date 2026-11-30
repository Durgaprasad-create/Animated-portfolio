import { Link } from 'react-router';

interface WebGLFallbackProps {
  title?: string;
  description?: string;
  showPortfolioLink?: boolean;
}

export function WebGLFallback({
  title = '3D Scene Unavailable',
  description = 'Your browser or device could not initialize a WebGL context. The full portfolio remains accessible without 3D graphics.',
  showPortfolioLink = true,
}: WebGLFallbackProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[260px] flex-col items-center justify-center rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6 text-center"
    >
      <p className="text-base font-semibold text-[var(--color-text-primary)]">{title}</p>
      <p className="mt-2 max-w-md text-sm text-[var(--color-text-secondary)]">{description}</p>
      {showPortfolioLink && (
        <Link
          to="/portfolio"
          className="mt-4 inline-flex items-center rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent-contrast)] transition hover:opacity-90"
        >
          Open Portfolio View
        </Link>
      )}
    </div>
  );
}
