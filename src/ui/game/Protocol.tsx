import { useState } from 'react';
import {
  ALL_FIELDS,
  SECTIONS,
  freeFieldsOf,
  legalFields,
  roundField,
  type Dart,
  type Field,
  type MatchState,
  type RoundResult,
  type Throw3,
} from '../../game/index.ts';
import { ErrorText, PlayerDot, Sheet } from '../components/common.tsx';
import { dartLabel, fieldLabel } from '../gameActions.ts';

function cellText(r: RoundResult | undefined): string {
  if (!r) return '–';
  if (r.struck) return '0 ✗';
  if (r.input.kind === 'stege') {
    const darts = r.input.omgangar.length * 3;
    return r.score === 0 ? `0 ✗ ×${darts}` : `${r.score} ×${darts}`;
  }
  return r.shanghai ? `${r.score} S+50` : String(r.score);
}

export function ProtocolSheet({
  state,
  colors,
  onClose,
  onEdit,
}: {
  state: MatchState;
  colors: Record<string, string>;
  onClose: () => void;
  onEdit?: (playerIndex: number, roundIndex: number) => void;
}) {
  return (
    <Sheet
      className="fullscreen-sheet"
      title="Protokoll"
      onClose={onClose}
      titleExtra={
        <button type="button" className="sheet-close" onClick={onClose}>
          ✕ Stäng
        </button>
      }
    >
      <div className="protocol-scroll">
        <table className="protocol">
          <thead>
            <tr>
              <th>Fält</th>
              {state.players.map((p, i) => (
                <th key={p.id} className={i === state.currentPlayerIndex ? 'active-col' : ''}>
                  <PlayerDot color={colors[p.id] ?? 'var(--pc-1)'} /> {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL_FIELDS.map((f) => (
              <tr key={String(f)}>
                <th scope="row">{f === 'stege' ? 'St' : f}</th>
                {state.players.map((p, pi) => {
                  const ri = p.rounds.findIndex((r) => r.field === f);
                  const r = ri >= 0 ? p.rounds[ri] : undefined;
                  return (
                    <td key={p.id} className={`num ${pi === state.currentPlayerIndex ? 'active-col' : ''}`}>
                      {r && onEdit ? (
                        <button
                          type="button"
                          className="cell-btn"
                          onClick={() => onEdit(pi, ri)}
                          aria-label={`${p.name}, ${fieldLabel(f)}: ${cellText(r)}. Rätta.`}
                        >
                          {cellText(r)}
                        </button>
                      ) : (
                        cellText(r)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Summa</th>
              {state.players.map((p, pi) => (
                <td key={p.id} className={`num ${pi === state.currentPlayerIndex ? 'active-col' : ''}`}>
                  <strong>{p.total}</strong>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {onEdit && <p className="muted sheet-help">Tryck på en ifylld ruta för att rätta rundan.</p>}
    </Sheet>
  );
}

const DART_OPTIONS: { value: string; dart: Dart }[] = [
  { value: 'M', dart: { section: 'miss' } },
  ...SECTIONS.flatMap((s) =>
    (['S', 'D', 'T'] as const).map((m) => ({ value: `${m}${s}`, dart: { section: s, mult: m } as Dart })),
  ),
];

function dartValue(d: Dart): string {
  if (d.section === 'miss' || d.section === 'bull') return 'M';
  return `${d.mult}${d.section}`;
}

/** Rätta en tidigare vanlig runda (editRound). Spellogiken avgör om rättningen är laglig. */
export function EditRoundSheet({
  state,
  playerIndex,
  roundIndex,
  error,
  onSave,
  onClose,
}: {
  state: MatchState;
  playerIndex: number;
  roundIndex: number;
  error: string | null;
  onSave: (darts: Throw3, field: Field) => void;
  onClose: () => void;
}) {
  const player = state.players[playerIndex]!;
  const round = player.rounds[roundIndex]!;
  const initial: Dart[] = round.input.kind === 'normal' ? [...round.input.darts] : [];
  const [darts, setDarts] = useState<Dart[]>(initial);
  const [field, setField] = useState<Field>(round.field);

  if (round.input.kind === 'stege') {
    return (
      <Sheet title={`Rätta ${player.name}: Stege`} onClose={onClose}>
        <p>Stegerundor kan inte rättas här. Använd Ångra under rundan.</p>
        <button type="button" className="big-btn" onClick={onClose}>
          Stäng
        </button>
      </Sheet>
    );
  }

  const inputs = player.rounds.map((r) => r.input);
  const before = freeFieldsOf(inputs.slice(0, roundIndex));
  const usedLater = new Set(inputs.slice(roundIndex + 1).map(roundField));
  const free = before.filter((f) => !usedLater.has(f));
  const throw3 = [darts[0]!, darts[1]!, darts[2]!] as const;
  const legal = legalFields(throw3, before).filter((f) => f !== 'stege' && !usedLater.has(f));
  const strike = legalFields(throw3, before).length === 0;
  const options = strike ? free : legal;
  const value = options.includes(field) ? field : (options[0] ?? null);

  return (
    <Sheet
      title={`Rätta ${player.name}: ${fieldLabel(round.field)}`}
      onClose={onClose}
      titleExtra={
        <button type="button" className="sheet-close" onClick={onClose}>
          ✕ Avbryt
        </button>
      }
    >
      <div className="edit-darts">
        {[0, 1, 2].map((i) => (
          <label key={i} className="field">
            <span>Pil {i + 1}</span>
            <select
              value={dartValue(darts[i]!)}
              onChange={(e) => {
                const opt = DART_OPTIONS.find((o) => o.value === e.target.value)!;
                setDarts((ds) => ds.map((d, j) => (j === i ? opt.dart : d)));
              }}
            >
              {DART_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.value === 'M' ? 'Miss' : dartLabel(o.dart)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <label className="field">
        <span>{strike ? 'Stryk fält (0 p)' : 'Fält'}</span>
        <select value={value === null ? '' : String(value)} onChange={(e) => setField(e.target.value === 'stege' ? 'stege' : (Number(e.target.value) as Field))}>
          {options.map((f) => (
            <option key={String(f)} value={String(f)}>
              {fieldLabel(f)}
            </option>
          ))}
        </select>
      </label>
      {options.length === 0 && <ErrorText>Inget fält kan väljas med de här pilarna.</ErrorText>}
      {error && <ErrorText>{error}</ErrorText>}
      <button
        type="button"
        className="big-btn primary"
        disabled={value === null}
        onClick={() => value !== null && onSave(throw3, value)}
      >
        Spara rättning
      </button>
    </Sheet>
  );
}
