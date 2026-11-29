import { SECTIONS, multValue, type Field, type Mult, type Section } from '../../game/index.ts';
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

const MULTS: { m: Mult; word: string }[] = [
  { m: 'S', word: 'Singel' },
  { m: 'D', word: 'Dubbel' },
  { m: 'T', word: 'Trippel' },
];

/**
 * Fast S/D/T-rad direkt ovanför nedre raden. Den valda siffran ligger kvar efter varje pil,
 * så flera pilar på samma siffra kräver bara ett tryck var.
 */
export function SdtBar({
  selected,
  dartNo,
  editing,
  onPick,
}: {
  selected: Section | null;
  dartNo: number;
  editing: boolean;
  onPick: (m: Mult) => void;
}) {
  return (
    <div className="sdt-bar" role="group" aria-label={selected === null ? 'Välj en siffra först' : `Pil ${dartNo} av 3: ${selected}`}>
      {MULTS.map(({ m, word }) => {
        const pts = selected === null ? null : multValue(m) * selected;
        return (
          <button
            key={m}
            type="button"
            className="sdt-bar-btn"
            disabled={selected === null}
            onClick={() => onPick(m)}
            aria-label={selected === null ? word : `${word} ${selected}, ${pts} poäng${editing ? ', ersätter pilen' : ''}`}
            data-testid={`sdt-${m}`}
          >
            <span className="sdt-letter">
              {m}
              {selected !== null && <span className="sdt-num">{selected}</span>}
            </span>
            <span className="sdt-sub">{pts === null ? 'välj siffra' : `${pts} p`}</span>
          </button>
        );
      })}
    </div>
  );
}
