import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Bottenark. Fokus flyttas till rubriken när arket öppnas och tillbaka när det stängs. */
export function Sheet({
  title,
  titleExtra,
  onClose,
  children,
  className = '',
  modal = true,
  labelledTitle = true,
}: {
  title: ReactNode;
  titleExtra?: ReactNode;
  /** Saknas för obligatoriska ark (ingen stängning utanför). */
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  modal?: boolean;
  labelledTitle?: boolean;
}) {
  const id = useId();
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    headRef.current?.focus({ preventScroll: true });
    return () => {
      if (prev && document.contains(prev)) prev.focus({ preventScroll: true });
    };
  }, []);
  return (
    <>
      {modal && <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />}
      <section
        className={`sheet ${className}`}
        role="dialog"
        aria-modal={modal ? 'true' : undefined}
        aria-labelledby={labelledTitle ? id : undefined}
      >
        <header className="sheet-head">
          <h2 id={id} ref={headRef} tabIndex={-1} className="sheet-title">
            {title}
          </h2>
          {titleExtra}
        </header>
        {children}
      </section>
    </>
  );
}

export function Toast({ text, onUndo, undoLabel = 'Ångra' }: { text: string; onUndo?: () => void; undoLabel?: string }) {
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-text">{text}</span>
      {onUndo && (
        <button type="button" className="toast-undo" onClick={onUndo}>
          ↶ {undoLabel}
        </button>
      )}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  help?: string;
}) {
  const id = useId();
  return (
    <div className="setting-row">
      <div className="setting-label">
        <span id={id}>{label}</span>
        {help && <small className="muted">{help}</small>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb" />
        </span>
        <span className="switch-text">{checked ? 'På' : 'Av'}</span>
      </button>
    </div>
  );
}

export function TopBar({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button type="button" className="topbar-back" onClick={onBack}>
          ‹ Tillbaka
        </button>
      ) : (
        <span />
      )}
      <h1 className="topbar-title">{title}</h1>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export function Crown({ size = 14, label = 'ledare' }: { size?: number; label?: string }) {
  return (
    <svg className="crown" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={label}>
      <path
        d="M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4z M4 20h16v2H4z"
        fill="var(--c-gold)"
        stroke="var(--c-on-gold)"
        strokeWidth="1"
      />
    </svg>
  );
}

export function PlayerDot({ color }: { color: string }) {
  return <span className="pdot" style={{ background: color }} aria-hidden="true" />;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p className="error-text" role="alert">
      ! {children}
    </p>
  );
}
