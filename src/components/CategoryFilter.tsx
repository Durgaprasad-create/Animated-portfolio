import { cn } from '@/utils/cn';

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface CategoryFilterProps<T extends string> {
  options: FilterOption<T>[];
  activeValue: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}

export function CategoryFilter<T extends string>({
  options,
  activeValue,
  onChange,
  ariaLabel = 'Filter categories',
}: CategoryFilterProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex rounded-lg bg-[var(--color-bg-muted)] p-1"
    >
      {options.map((option) => {
        const active = option.value === activeValue;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-md px-3.5 py-1.5 text-sm font-medium transition',
              active
                ? 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] shadow-xs'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
            )}
          >
            {option.label}
            {typeof option.count === 'number' ? ` (${option.count})` : ''}
          </button>
        );
      })}
    </div>
  );
}
