import { formatAverage, formatMpr, playerStats, type MatchState } from '../../game/index.ts';
import { formatWholePercent } from '../colors.ts';
import { Crown, PlayerDot } from '../components/common.tsx';

export function ScoreBoard({
  state,
  colors,
  leaders,
  preliminary,
  compact,
  onOpen,
  flashId,
  newLeaderId,
  onlyActiveAndLeader,
  onShowAll,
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
  onlyActiveAndLeader?: boolean;
  onShowAll?: () => void;
}) {
  const n = state.players.length;
  const active = state.currentPlayerIndex;
  let rows = state.players.map((p, i) => ({ p, i }));
  let hidden = 0;
  if (onlyActiveAndLeader) {
    const keep = rows.filter(({ p, i }) => i === active || leaders.includes(p.id));
    hidden = rows.length - keep.length;
    rows = keep;
  }
  return (
    <div
      className={`scoreboard ${compact ? 'compact' : ''}`}
      style={{ ['--n' as string]: Math.max(1, rows.length + (hidden ? 1 : 0)) }}
    >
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
          {rows.map(({ p, i }) => {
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
          {hidden > 0 && (
            <tr className="sb-row sb-more">
              <td colSpan={6}>
                <button
                  type="button"
                  className="link-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowAll?.();
                  }}
                >
                  +{hidden} spelare
                </button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
