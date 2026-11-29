import { ALL_FIELDS, multValue, type Dart, type Field, type RoundResult } from '../../game/index.ts';
import { dartLabel, dartSpoken, fieldLabel } from '../gameActions.ts';

export type FieldStatus = Map<Field, RoundResult>;

export function dartPoints(d: Dart): string {
  if (d.section === 'miss' || d.section === 'bull') return '0 p';
  return `${multValue(d.mult) * d.section} p`;
}

export function DartSlots({
  darts,
  editingIndex,
  onSlot,
  ladder,
  label = 'Pil',
}: {
  darts: readonly Dart[];
  editingIndex: number | null;
  onSlot: (i: number) => void;
  ladder: boolean;
  label?: string;
}) {
  const nextEmpty = editingIndex === null ? darts.length : -1;
  return (
    <div className="dart-slots">
      {[0, 1, 2].map((i) => {
        const d = darts[i];
        const editing = editingIndex === i;
        const cls = `dart-slot ${d ? 'filled' : ''} ${i === nextEmpty ? 'next' : ''} ${editing ? 'editing' : ''}`;
        const text = d ? dartLabel(d, ladder && d.section !== 'miss') : '·';
        const aria = d ? `${label} ${i + 1}: ${dartSpoken(d)}${editing ? ', ändras' : ''}` : `${label} ${i + 1}: tom`;
        return (
          <button
            key={i}
            type="button"
            className={cls}
            disabled={!d}
            onClick={() => d && onSlot(i)}
            aria-label={aria}
            data-testid={`slot-${i + 1}`}
          >
            <span className="slot-no">{i + 1}</span>
            <span className="slot-val">{editing ? `Ändrar pil ${i + 1}` : text}</span>
            {d && !ladder && !editing && <span className="slot-pts">{dartPoints(d)}</span>}
            {i === nextEmpty && <span className="caret" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

export function FieldStrip({ status }: { status: FieldStatus }) {
  const free = ALL_FIELDS.filter((f) => !status.has(f));
  return (
    <div className="field-strip" aria-label={`Lediga fält: ${free.map(fieldLabel).join(', ')}`} role="img">
      {ALL_FIELDS.map((f) => {
        const r = status.get(f);
        const cls = r ? (r.struck || (f === 'stege' && r.score === 0) ? 'chip struck' : 'chip taken') : 'chip';
        const label = f === 'stege' ? 'St' : String(f);
        return (
          <span key={String(f)} className={cls} aria-hidden="true">
            {r ? (r.struck ? `${label}✗` : f === 'stege' && r.score === 0 ? 'St✗' : `${label}✓`) : label}
          </span>
        );
      })}
    </div>
  );
}

export function RoundInfo({
  target,
  roundPoints,
  darts,
  editingIndex,
  onSlot,
  status,
  banner,
}: {
  target: Field | null;
  roundPoints: number;
  darts: readonly Dart[];
  editingIndex: number | null;
  onSlot: (i: number) => void;
  status: FieldStatus;
  banner: string | null;
}) {
  return (
    <div className="round-info">
      <div className="ri-top">
        <span className="target-badge" data-testid="target">
          Mål: {target === null ? '–' : fieldLabel(target)}
        </span>
        <span className="muted ri-hint">{banner ?? 'lägsta lediga'}</span>
        <span className="ri-points num">Runda: {roundPoints} p</span>
      </div>
      <DartSlots darts={darts} editingIndex={editingIndex} onSlot={onSlot} ladder={false} />
      <FieldStrip status={status} />
    </div>
  );
}
