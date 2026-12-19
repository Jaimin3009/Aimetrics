export interface LoadingStateProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function LoadingState({
  message = 'Loading...',
  size = 'md',
  className = '',
}: LoadingStateProps) {
  const sizeClasses = {
    sm: 'w-6 h-6 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  }[size];

  const textSizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
  }[size];

  return (
    <div
      className={`loading-state ${className}`.trim()}
      data-testid="loading-state"
      role="status"
      aria-live="polite"
    >
      <div className={`loading-spinner ${sizeClasses}`} aria-hidden="true" />
      {message && <p className={textSizeClasses}>{message}</p>}
    </div>
  );
}

export function PageLoadingState() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <LoadingState message="Loading page..." size="lg" />
    </div>
  );
}

export function InlineLoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div
      className="flex items-center gap-2 text-[var(--color-muted)]"
      role="status"
      aria-live="polite"
    >
      <div className="loading-spinner h-5 w-5 border-2" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
