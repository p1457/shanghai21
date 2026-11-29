import {
  isShanghai,
  numberFieldScore,
  SHANGHAI_BONUS,
  stegePoints,
  type Dart,
  type Field,
  type Mult,
  type Section,
  type Throw3,
} from '../../game/index.ts';
import { Sheet } from '../components/common.tsx';
import { dartLabel, fieldLabel } from '../gameActions.ts';

const MULTS: { m: Mult; word: string; v: number }[] = [
  { m: 'S', word: 'Singel', v: 1 },
  { m: 'D', word: 'Dubbel', v: 2 },
  { m: 'T', word: 'Trippel', v: 3 },
];

export function SdtSheet({
  number,
  dartNo,
  isTaken,
  ladder,
  onPick,
  onClose,
  editing = false,
}: {
  number: Section;
  dartNo: number;
  isTaken: boolean;
  ladder: boolean;
  onPick: (m: Mult) => void;
  onClose: () => void;
  /** Pilen ersätter en redan inmatad pil. */
  editing?: boolean;
}) {
  return (
    <Sheet
      className="sdt-sheet"
      modal={false}
      title={
        <>
          {ladder ? 'Stegpil' : editing ? 'Ändrar pil' : 'Pil'} {dartNo} av 3: <span className="sdt-big">{number}</span>
        </>
      }
      titleExtra={
        ladder ? (
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Stäng">
            ✕ Stäng
          </button>
        ) : (
          <button type="button" className="sheet-close swap" onClick={onClose} data-testid="byt-siffra">
            ✕ Byt siffra
          </button>
        )
      }
    >
      <div className="sdt-row">
        {MULTS.map(({ m, word, v }) => (
          <button
            key={m}
            type="button"
            className="sdt-btn"
            onClick={() => onPick(m)}
            aria-label={`${word} ${number}, ${v * number} poäng`}
            data-testid={`sdt-${m}`}
          >
            <span className="sdt-letter">{m}</span>
            <span className="sdt-sub">{v * number} p</span>
          </button>
        ))}
      </div>
      {ladder ? (
        <p className="sheet-help muted">Räknas i stegen om omgången lyckas</p>
      ) : (
        isTaken && <p className="sheet-help muted">Siffran {number} är upptagen – pilen räknas ändå i rundan</p>
      )}
    </Sheet>
  );
}

export function BullSheet({
  dartNo,
  onPick,
  onClose,
}: {
  dartNo: number;
  onPick: (m: 'bull' | 'bullseye') => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      className="sdt-sheet"
      modal={false}
      title={`Stegpil ${dartNo} av 3: Bull`}
      titleExtra={
        <button type="button" className="sheet-close" onClick={onClose} aria-label="Stäng">
          ✕ Stäng
        </button>
      }
    >
      <div className="sdt-row two">
        <button type="button" className="sdt-btn" onClick={() => onPick('bull')} data-testid="bull-bull">
          <span className="sdt-letter small">Bull</span>
          <span className="sdt-sub">yttre, 25 p</span>
        </button>
        <button type="button" className="sdt-btn" onClick={() => onPick('bullseye')} data-testid="bull-bullseye">
          <span className="sdt-letter small">Bullseye</span>
          <span className="sdt-sub">inre, 50 p</span>
        </button>
      </div>
      <p className="sheet-help muted">Räknas i stegen om omgången lyckas</p>
    </Sheet>
  );
}

export interface FieldOption {
  field: Field;
  points: number;
  shanghai: boolean;
}

/** Alternativ för fältval, bäst först. Poängen räknas av spellogiken. */
export function fieldOptions(darts: Throw3, legal: readonly Field[]): FieldOption[] {
  return legal
    .map((f) =>
      f === 'stege'
        ? { field: f, points: stegePoints([darts]), shanghai: false }
        : { field: f, points: numberFieldScore(darts, f), shanghai: isShanghai(darts, f) },
    )
    .sort((a, b) => b.points - a.points);
}

function DartsReminder({ darts }: { darts: readonly Dart[] }) {
  return <span className="sheet-darts">{darts.map((d) => dartLabel(d)).join(' · ')}</span>;
}

export function FieldChoiceSheet({
  darts,
  options,
  notice,
  onChoose,
  onEditDarts,
}: {
  darts: Throw3;
  options: FieldOption[];
  notice?: string | null;
  onChoose: (f: Field) => void;
  onEditDarts: () => void;
}) {
  return (
    <Sheet className="choice-sheet" modal={false} title="Välj fält för rundan" titleExtra={<DartsReminder darts={darts} />}>
      {notice && (
        <p className="notice" role="alert">
          ✗ {notice}
        </p>
      )}
      <div className="choice-list">
        {options.map((o) => (
          <button
            key={String(o.field)}
            type="button"
            className="choice-btn"
            onClick={() => onChoose(o.field)}
            data-testid={`choose-${String(o.field)}`}
          >
            <span className="choice-field">{fieldLabel(o.field)}</span>
            <span className="choice-pts num">{o.shanghai ? o.points - SHANGHAI_BONUS : o.points} p</span>
            {o.shanghai && <span className="gold-badge">★ SHANGHAI +{SHANGHAI_BONUS} = {o.points} p</span>}
            {o.field === 'stege' && <span className="muted">(kan förlängas)</span>}
          </button>
        ))}
      </div>
      <button type="button" className="text-btn" onClick={onEditDarts}>
        ‹ Ändra pilar
      </button>
    </Sheet>
  );
}

export function StrikeSheet({
  darts,
  free,
  suggested,
  notice,
  onStrike,
  onEditDarts,
}: {
  darts: Throw3;
  free: readonly Field[];
  suggested: Field | null;
  notice?: string | null;
  onStrike: (f: Field) => void;
  onEditDarts: () => void;
}) {
  return (
    <Sheet className="choice-sheet" modal={false} title="✗ Inget ledigt fält träffat" titleExtra={<DartsReminder darts={darts} />}>
      {notice && (
        <p className="notice" role="alert">
          ✗ {notice}
        </p>
      )}
      <p className="sheet-sub">Välj ett fält att stryka (0 p)</p>
      <div className="strike-grid">
        {free.map((f) => (
          <button
            key={String(f)}
            type="button"
            className={`strike-btn ${suggested === f ? 'target' : ''}`}
            onClick={() => onStrike(f)}
            aria-label={`Stryk ${fieldLabel(f)}${suggested === f ? ', förslag' : ''}`}
            data-testid={`strike-${String(f)}`}
          >
            {f === 'stege' ? 'St' : f}
            {suggested === f && <span className="strike-suggest">Förslag</span>}
          </button>
        ))}
      </div>
      <button type="button" className="text-btn" onClick={onEditDarts}>
        ‹ Ändra pilar
      </button>
    </Sheet>
  );
}

export function StayContinueSheet({
  completed,
  points,
  onStay,
  onContinue,
  onEditDarts,
}: {
  completed: number;
  /** Stegens poäng hittills (summan av pilarna). */
  points: number;
  onStay: () => void;
  onContinue: () => void;
  onEditDarts: () => void;
}) {
  const darts = completed * 3;
  return (
    <Sheet className="choice-sheet stay-sheet" modal={false} title={`✓ Stegen håller! ${darts} pilar`}>
      <div className="stay-row">
        <button
          type="button"
          className="big-btn primary"
          onClick={onStay}
          data-testid="stege-stanna"
        >
          <span>STANNA</span> <small>({points} p)</small>
        </button>
        {completed < 7 && (
          <button
            type="button"
            className="big-btn target-border"
            onClick={onContinue}
            data-testid="stege-fortsatt"
          >
            <span>FORTSÄTT</span> <small>(+3 pilar, riskerar {points} p)</small>
          </button>
        )}
      </div>
      <div className="stay-foot">
        <button type="button" className="text-btn" onClick={onEditDarts}>
          ‹ Ändra pilar
        </button>
        <span className="muted">Missar du en pil blir stegen 0 p.</span>
      </div>
    </Sheet>
  );
}
