import { useMemo, type KeyboardEvent } from 'react';
import {
  BOARD_ORDER,
  SECTIONS,
  boardIndex,
  omgangValid,
  type Dart,
  type Section,
} from '../../game/index.ts';

const BULL: Dart = { section: 'bull', mult: 'bull' };
const OPTIONS: Dart[] = SECTIONS.map((s) => ({ section: s, mult: 'S' as const }));

/** Kan omgång k med pilarna `darts` ännu bli giltig? Avgörs av spellogikens omgangValid. */
export function canComplete(prev: readonly Section[], darts: readonly Dart[], k: number): boolean {
  if (darts.length >= 3) return omgangValid(prev, darts.slice(0, 3), k);
  const opts = k === 7 ? [...OPTIONS, BULL] : OPTIONS;
  return opts.some((o) => canComplete(prev, [...darts, o], k));
}

export interface LadderCandidates {
  sections: Set<Section>;
  bull: boolean;
  possible: boolean;
}

export function ladderCandidates(prev: readonly Section[], current: readonly Dart[], k: number): LadderCandidates {
  const possible = canComplete(prev, current, k);
  const sections = new Set<Section>();
  let bull = false;
  if (possible && current.length < 3) {
    for (const s of SECTIONS) if (canComplete(prev, [...current, { section: s, mult: 'S' }], k)) sections.add(s);
    if (k === 7) bull = canComplete(prev, [...current, BULL], k);
  }
  return { sections, bull, possible };
}

const DEG = Math.PI / 180;
const pt = (r: number, a: number) => `${(r * Math.cos(a * DEG)).toFixed(2)} ${(r * Math.sin(a * DEG)).toFixed(2)}`;

function sectorPath(i: number, r0: number, r1: number): string {
  const a = -90 + i * 18;
  const a0 = a - 9;
  const a1 = a + 9;
  return `M ${pt(r1, a0)} A ${r1} ${r1} 0 0 1 ${pt(r1, a1)} L ${pt(r0, a1)} A ${r0} ${r0} 0 0 0 ${pt(r0, a0)} Z`;
}

function arcPath(r: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${pt(r, a0)} A ${r} ${r} 0 ${large} 1 ${pt(r, a1)}`;
}

/** Bågens utsträckning i tavlans index: start och längd. */
function arcExtent(sections: readonly Section[]): { start: number; len: number } | null {
  if (sections.length === 0) return null;
  const present = new Array<boolean>(20).fill(false);
  for (const s of sections) present[boardIndex(s)] = true;
  if (sections.length >= 20) return { start: 0, len: 20 };
  for (let i = 0; i < 20; i++) if (present[i] && !present[(i + 19) % 20]) return { start: i, len: sections.length };
  return null;
}

const MULT_WORD = { S: 'singel', D: 'dubbel', T: 'trippel' } as const;

export function LadderBoard({
  ladder,
  roundDarts,
  allDarts,
  candidates,
  omgang,
  failed,
  onSector,
  onBull,
}: {
  /** Stegens sektioner (lyckade omgångar). */
  ladder: readonly Section[];
  /** Pilar i pågående omgång. */
  roundDarts: readonly Dart[];
  /** Alla registrerade stegpilar i turen (för S/D/T-brickor). */
  allDarts: readonly Dart[];
  candidates: LadderCandidates;
  omgang: number;
  failed: boolean;
  onSector: (s: Section) => void;
  onBull: () => void;
}) {
  const inLadder = useMemo(() => new Set(ladder), [ladder]);
  const hitOrder = new Map<Section, number>();
  roundDarts.forEach((d, i) => {
    if (d.section !== 'miss' && d.section !== 'bull' && !hitOrder.has(d.section)) hitOrder.set(d.section, i + 1);
  });
  const badge = new Map<Section | 'bull', string>();
  for (const d of allDarts) {
    if (d.section === 'miss') continue;
    if (d.section === 'bull') badge.set('bull', d.mult === 'bull' ? 'B' : 'BE');
    else badge.set(d.section, d.mult);
  }
  const ext = arcExtent(ladder);
  const bullActive = omgang === 7;
  const key = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  return (
    <svg
      className={`ladder-board ${failed ? 'failed' : ''}`}
      viewBox="-215 -215 430 430"
      role="group"
      aria-label="Darttavla för stegen"
      data-testid="ladder-board"
    >
      {BOARD_ORDER.map((s, i) => {
        const a = -90 + i * 18;
        const inL = inLadder.has(s);
        const hit = hitOrder.get(s);
        const cand = candidates.sections.has(s) && !inL && hit === undefined;
        const status = hit !== undefined ? 'hit' : inL ? 'in' : cand ? 'cand' : 'neutral';
        const b = badge.get(s);
        const parts = [String(s)];
        if (inL) parts.push('i stegen');
        if (hit !== undefined) parts.push(`pil ${hit} i omgången`);
        if (cand) parts.push('möjlig');
        if (b) parts.push(MULT_WORD[b as 'S' | 'D' | 'T']);
        const [lx, ly] = pt(160, a).split(' ').map(Number) as [number, number];
        const [bx, by] = pt(120, a).split(' ').map(Number) as [number, number];
        return (
          <g
            key={s}
            className={`sector ${status} ${i % 2 ? 'alt' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={parts.join(', ')}
            data-section={s}
            onClick={() => onSector(s)}
            onKeyDown={key(() => onSector(s))}
          >
            <path d={sectorPath(i, 52, 196)} className="sector-fill" />
            <text x={lx} y={ly} className="sector-label" textAnchor="middle" dominantBaseline="central">
              {s}
              {inL && hit === undefined ? '✓' : ''}
              {cand ? '+' : ''}
            </text>
            {hit !== undefined && (
              <text x={pt(184, a).split(' ')[0]} y={pt(184, a).split(' ')[1]} className="sector-order" textAnchor="middle" dominantBaseline="central">
                {hit}
              </text>
            )}
            {b && (
              <g className="sdt-badge" aria-hidden="true">
                <circle cx={bx} cy={by} r={11} />
                <text x={bx} y={by} textAnchor="middle" dominantBaseline="central">
                  {b}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {ext && (
        <g className="ladder-arc" aria-hidden="true">
          {ext.len >= 20 ? (
            <circle r={202} />
          ) : (
            <path d={arcPath(202, -90 + ext.start * 18 - 9, -90 + (ext.start + ext.len - 1) * 18 + 9)} />
          )}
          {ext.len < 20 &&
            [
              { a: -90 + ext.start * 18 - 9, dir: -1 },
              { a: -90 + (ext.start + ext.len - 1) * 18 + 9, dir: 1 },
            ].map(({ a, dir }) => {
              const tip = pt(202, a + dir * 5);
              const b1 = pt(196, a);
              const b2 = pt(208, a);
              return <polygon key={dir} points={`${tip} ${b1} ${b2}`} />;
            })}
        </g>
      )}
      <g
        className={`bull ${bullActive ? (candidates.bull ? 'cand' : 'active') : 'inactive'} ${roundDarts.some((d) => d.section === 'bull') ? 'hit' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={bullActive ? 'Bull' : 'Bull, räknas bara i omgång 7'}
        onClick={onBull}
        onKeyDown={key(onBull)}
        data-testid="ladder-bull"
      >
        <circle r={48} className="bull-fill" />
        <text y={bullActive ? 0 : -8} textAnchor="middle" dominantBaseline="central" className="bull-label">
          BULL
        </text>
        {!bullActive && (
          <text y={14} textAnchor="middle" dominantBaseline="central" className="bull-sub">
            omg. 7
          </text>
        )}
        {badge.get('bull') && (
          <g className="sdt-badge" aria-hidden="true">
            <circle cx={0} cy={30} r={11} />
            <text x={0} y={30} textAnchor="middle" dominantBaseline="central">
              {badge.get('bull')}
            </text>
          </g>
        )}
      </g>
    </svg>
  );
}
