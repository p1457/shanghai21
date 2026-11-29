import { SECTIONS, type Field, type Section } from '../../game/index.ts';
import type { FieldStatus } from './RoundInfo.tsx';

export function NumberGrid({
  status,
  target,
  selected,
  onNumber,
}: {
  status: FieldStatus;
  target: Field | null;
  /** Förvald siffra (ligger kvar tills rundan är slut). */
  selected: Section | null;
  onNumber: (n: Section) => void;
}) {
  return (
    <div className="num-grid">
      {SECTIONS.map((n) => {
        const r = status.get(n);
        const isTarget = target === n;
        const isSelected = selected === n;
        const aria = `${n}${r ? `, upptagen, ${r.struck ? 'struken' : `${r.score} poäng`}` : ''}${isTarget ? ', mål' : ''}`;
        return (
          <button
            key={n}
            type="button"
            className={`num-btn ${r ? 'taken' : ''} ${isTarget ? 'target' : ''} ${isSelected ? 'selected' : ''}`}
            onClick={() => onNumber(n)}
            aria-label={aria}
            aria-pressed={isSelected}
            data-testid={`num-${n}`}
          >
            <span className="num-val">{n}</span>
            {r && <span className="num-check" aria-hidden="true">{r.struck ? '✗' : '✓'}</span>}
            {r && <span className="num-score" aria-hidden="true">{r.struck ? '0' : r.score}</span>}
            {isTarget && <span className="num-target" aria-hidden="true">MÅL</span>}
          </button>
        );
      })}
    </div>
  );
}
