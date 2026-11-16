export function LoadingState({ rows = 3 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-5 w-44 rounded bg-white/10" />
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-20 rounded-xl border border-hairline bg-white/5" />
      ))}
    </div>
  );
}

export function EmptyState({
  message,
  action,
  icon,
}: {
  message: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-hairline bg-night/40 px-6 py-12 text-center">
      {icon && <div className="mb-3 flex justify-center text-muted">{icon}</div>}
      <p className="mx-auto max-w-md text-sm text-muted">{message}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-pink-accent/40 bg-pink-accent/10 p-4 text-sm text-pink-accent"
    >
      {message}
    </div>
  );
}
