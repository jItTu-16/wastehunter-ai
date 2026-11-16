import { X } from "lucide-react";
import type { PropsWithChildren } from "react";

export function Modal({
  children,
  onClose,
  title,
  description,
}: PropsWithChildren<{ onClose: () => void; title?: string; description?: string }>) {
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-night/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={onClose}
    >
      <div
        className="my-8 w-full max-w-lg rounded-2xl border border-hairline bg-ink-deep shadow-2xl animate-fade-up"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-hairline p-6">
            <div>
              {title && (
                <h2 className="font-display text-xl font-semibold text-white">{title}</h2>
              )}
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <button
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-muted transition hover:bg-white/10 hover:text-white"
              onClick={onClose}
              type="button"
            >
              <X size={18} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
