import { Fragment, type ReactNode } from 'react';
import {
  dismissToast,
  pauseToast,
  resumeToast,
  useToasts,
  type ToastRecord,
  type ToastVariant,
} from './toast';

const TELEMETRY_TOKEN_RE =
  /\b(\d+(?:[.,]\d+)?\s*(?:×\s*\d+(?:\s*px)?|(?:KB|MB|GB|TB|B|px)\b|%))|\b(\d+(?:\.\d+)?)\b/gi;

function renderTelemetryText(text: string): ReactNode {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(TELEMETRY_TOKEN_RE)) {
    const start = match.index ?? 0;
    const token = match[0];
    if (start > lastIndex) {
      nodes.push(<Fragment key={`t-${lastIndex}`}>{text.slice(lastIndex, start)}</Fragment>);
    }
    nodes.push(
      <span key={`n-${start}`} className="pb-toast-num">
        {token}
      </span>
    );
    lastIndex = start + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`t-${lastIndex}-end`}>{text.slice(lastIndex)}</Fragment>);
  }

  return nodes.length > 0 ? nodes : text;
}

function VariantGlyph({ variant }: { variant: ToastVariant }) {
  switch (variant) {
    case 'success':
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case 'warning':
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      );
    case 'error':
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      );
    case 'loading':
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-spin"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
      );
    case 'info':
    default:
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      );
  }
}

const VARIANT_ICON_CLASS: Record<ToastVariant, string> = {
  info: 'pb-toast-icon pb-toast-icon-info',
  loading: 'pb-toast-icon pb-toast-icon-loading',
  success: 'pb-toast-icon pb-toast-icon-success',
  warning: 'pb-toast-icon pb-toast-icon-warning',
  error: 'pb-toast-icon pb-toast-icon-error',
};

const VARIANT_PROGRESS_CLASS: Record<ToastVariant, string> = {
  info: 'pb-toast-progress pb-toast-progress-info',
  loading: 'pb-toast-progress pb-toast-progress-loading',
  success: 'pb-toast-progress pb-toast-progress-success',
  warning: 'pb-toast-progress pb-toast-progress-warning',
  error: 'pb-toast-progress pb-toast-progress-error',
};

function ToastCard({ item }: { item: ToastRecord }) {
  const isUrgent = item.variant === 'warning' || item.variant === 'error';

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      aria-live={isUrgent ? 'assertive' : 'polite'}
      aria-atomic="true"
      data-variant={item.variant}
      onMouseEnter={() => pauseToast(item.id)}
      onMouseLeave={() => resumeToast(item.id)}
      className={`pb-toast-card ${item.exiting ? 'is-exiting' : ''}`}
    >
      <div className={VARIANT_ICON_CLASS[item.variant]}>
        <VariantGlyph variant={item.variant} />
      </div>

      <div className="pb-toast-body">
        <p className="pb-toast-msg">{renderTelemetryText(item.message)}</p>
        {item.description && (
          <p className="pb-toast-desc">{renderTelemetryText(item.description)}</p>
        )}
      </div>

      <div className="pb-toast-controls">
        {item.action && (
          <button
            type="button"
            onClick={() => {
              item.action?.onClick();
              dismissToast(item.id);
            }}
            className="pb-toast-action"
          >
            {item.action.label}
          </button>
        )}

        <button
          type="button"
          onClick={() => dismissToast(item.id)}
          className="pb-toast-close"
          aria-label="Dismiss notification"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      {item.duration > 0 && (
        <span
          aria-hidden="true"
          className={VARIANT_PROGRESS_CLASS[item.variant]}
          style={{ animationDuration: `${item.duration}ms` }}
        />
      )}
    </div>
  );
}

export default function ToastViewport() {
  const items = useToasts();

  if (items.length === 0) return null;

  return (
    <div aria-label="Notifications" className="pb-toast-viewport">
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}
