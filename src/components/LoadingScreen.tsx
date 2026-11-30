interface LoadingScreenProps {
  label?: string;
}

export function LoadingScreen({ label = 'Loading interactive assets…' }: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6 text-center"
    >
      <div
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--color-border-subtle)] border-t-[var(--color-accent)]"
      />
      <p className="text-sm font-medium text-[var(--color-text-secondary)]">{label}</p>
    </div>
  );
}
