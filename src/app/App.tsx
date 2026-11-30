import { AppProviders } from '@/app/AppProviders';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { AppRouter } from '@/app/Router';

export function App() {
  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-xl font-bold">Application Error</h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{error.message}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent-contrast)]"
          >
            Reload View
          </button>
        </div>
      )}
    >
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </ErrorBoundary>
  );
}
