import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatAverage, formatMpr, playerStats, type MatchState } from '../../game/index.ts';
import { formatWholePercent } from '../colors.ts';
import { Crown, PlayerDot } from '../components/common.tsx';
import { motionEnabled } from '../effects.ts';
import { useSettings } from '../settings.tsx';

/** Högst så här många spelarrader syns samtidigt; resten nås genom scroll. */
export const VISIBLE_ROWS = 5;

export function ScoreBoard({
  state,
  colors,
  leaders,
  preliminary,
  compact,
  onOpen,
  flashId,
  newLeaderId,
}: {
  state: MatchState;
  colors: Record<string, string>;
  leaders: readonly string[];
  /** Preliminär poäng för aktiv spelare (visas vid högst 6 spelare). */
  preliminary: number | null;
  compact: boolean;
  onOpen: () => void;
  flashId?: string | null;
  newLeaderId?: string | null;
}) {
  const settings = useSettings();
  const n = state.players.length;
  const active = state.currentPlayerIndex;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ above: false, below: false });

  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const above = el.scrollTop > 1;
    const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setEdges((e) => (e.above === above && e.below === below ? e : { above, below }));
  }, []);

  // Vid turbyte: visa den aktiva spelaren med två grannar ovanför och två under
  // (vid kanterna de fem närmaste).
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || active === null || n <= VISIBLE_ROWS) {
      if (el) el.style.maxHeight = '';
      updateEdges();
      return;
    }
    const rows = el.querySelectorAll<HTMLTableRowElement>('tbody .sb-row');
    const first = Math.max(0, Math.min(active - 2, n - VISIBLE_ROWS));
    const head = el.querySelector('thead')?.getBoundingClientRect().height ?? 0;
    // Exakt fem rader synliga (raderna kan skilja sig någon pixel, t.ex. den aktiva ramen).
    let visible = head;
    for (let i = first; i < first + VISIBLE_ROWS; i++) visible += rows[i]?.getBoundingClientRect().height ?? 0;
    el.style.maxHeight = `${Math.ceil(visible)}px`;
    const target = Math.max(0, (rows[first]?.offsetTop ?? 0) - head);
    const smooth = motionEnabled(settings);
    if (typeof el.scrollTo === 'function') el.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' });
    else el.scrollTop = target;
    updateEdges();
  }, [active, n, compact, settings, updateEdges]);

  useEffect(() => {
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges]);

  return (
    <div
      className={`scoreboard ${compact ? 'compact' : ''} ${n > VISIBLE_ROWS ? 'scrolling' : ''}`}
      style={{ ['--n' as string]: Math.min(n, VISIBLE_ROWS) }}
    >
      <div className="sb-scroll" ref={scrollRef} onScroll={updateEdges} data-testid="scoreboard-scroll">
        <table onClick={onOpen} aria-label="Resultattavla. Tryck för protokoll.">
          <thead>
            <tr>
              <th className="c-mark" aria-hidden="true" />
              <th className="c-name">Spelare</th>
              <th className="c-num">Poäng</th>
              <th className="c-num">Snitt</th>
              <th className="c-num c-mpr">MPR</th>
              <th className="c-num">Träff%</th>
            </tr>
          </thead>
          <tbody>
            {state.players.map((p, i) => {
              const s = playerStats(p);
              const isActive = i === active;
              const isLeader = leaders.includes(p.id);
              return (
                <tr
                  key={p.id}
                  className={`sb-row ${isActive ? 'active' : ''} ${flashId === p.id ? 'flash' : ''} ${
                    newLeaderId === p.id ? 'new-leader' : ''
                  }`}
                  aria-current={isActive ? 'true' : undefined}
                  data-testid={`sb-${p.name}`}
                >
                  <td className="c-mark" aria-hidden="true">
                    {isActive ? '▶' : ''}
                  </td>
                  <td className="c-name" style={{ borderLeftColor: colors[p.id] }}>
                    <span className="sb-name">
                      <PlayerDot color={colors[p.id] ?? 'var(--pc-1)'} />
                      <span className="sb-name-text">{p.name}</span>
                      {isLeader && <Crown />}
                    </span>
                  </td>
                  <td className="c-num c-score">
                    <span data-testid={`score-${p.name}`}>{p.total}</span>
                    {isActive && preliminary !== null && preliminary > 0 && n <= 6 && (
                      <span className="sb-prelim"> +{preliminary}</span>
                    )}
                  </td>
                  <td className="c-num">{formatAverage(s.average)}</td>
                  <td className="c-num c-mpr">{formatMpr(s.mpr)}</td>
                  <td className="c-num">{formatWholePercent(s.hitPercent)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {edges.above && (
        <span className="sb-edge top" aria-hidden="true" data-testid="sb-more-above">
          ▲
        </span>
      )}
      {edges.below && (
        <span className="sb-edge bottom" aria-hidden="true" data-testid="sb-more-below">
          ▼
        </span>
      )}
      {n > VISIBLE_ROWS && <span className="sr-only">Resultattavlan visar fem spelare åt gången och kan scrollas.</span>}
    </div>
  );
}
