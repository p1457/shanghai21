export type StegeButtonState =
  | { kind: 'free'; enabled: boolean }
  | { kind: 'locked' }
  | { kind: 'used'; score: number }
  | { kind: 'struck' }
  | { kind: 'cancel'; enabled: boolean; label: string };

export function BottomBar({
  missEnabled,
  onMiss,
  stege,
  onStege,
  undoLabel,
  onUndo,
  undoLeft,
  nextEnabled,
  onNext,
}: {
  missEnabled: boolean;
  onMiss: () => void;
  stege: StegeButtonState;
  onStege: () => void;
  undoLabel: string | null;
  onUndo: () => void;
  undoLeft: boolean;
  nextEnabled: boolean;
  onNext: () => void;
}) {
  let stegeEl;
  switch (stege.kind) {
    case 'free':
      stegeEl = (
        <button type="button" className="bb-btn bb-stege" aria-pressed="false" disabled={!stege.enabled} onClick={onStege}>
          STEGE
        </button>
      );
      break;
    case 'locked':
      stegeEl = (
        <button type="button" className="bb-btn bb-stege locked" aria-pressed="true" disabled>
          <span aria-hidden="true">🔒︎</span> STEGE · LÅST
        </button>
      );
      break;
    case 'used':
      stegeEl = (
        <button type="button" className="bb-btn bb-stege" disabled>
          Stege ✓ {stege.score}
        </button>
      );
      break;
    case 'struck':
      stegeEl = (
        <button type="button" className="bb-btn bb-stege" disabled>
          Stege ✗
        </button>
      );
      break;
    case 'cancel':
      stegeEl = (
        <button type="button" className="bb-btn bb-cancel" disabled={!stege.enabled} onClick={onStege} data-testid="stege-avbryt">
          {stege.label}
        </button>
      );
      break;
  }
  return (
    <nav className={`bottom-bar ${undoLeft ? 'undo-left' : ''}`} aria-label="Inmatning">
      <button type="button" className="bb-btn bb-miss" disabled={!missEnabled} onClick={onMiss} data-testid="miss">
        <span>MISS</span>
        <small>(även bull)</small>
      </button>
      {stegeEl}
      <button
        type="button"
        className="bb-btn bb-undo"
        disabled={!undoLabel}
        onClick={onUndo}
        aria-label={undoLabel ?? 'Ångra'}
        data-testid="undo"
      >
        <span>↶ ÅNGRA</span>
        {undoLabel && <small>{undoLabel.replace(/^Ångra /, '')}</small>}
      </button>
      <button
        type="button"
        className="bb-btn bb-next"
        disabled={!nextEnabled}
        onClick={onNext}
        aria-label="Nästa: resten av rundans pilar blir miss"
        data-testid="next"
      >
        <span>NÄSTA ›</span>
        <small>resten miss</small>
      </button>
    </nav>
  );
}
