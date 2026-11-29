import { useEffect, useMemo, useRef, useState } from 'react';
import { formatAverage, formatMpr, playerStats, type MatchState } from '../../game/index.ts';
import { formatWholePercent } from '../colors.ts';
import { Crown, PlayerDot } from '../components/common.tsx';
import { motionEnabled, playEffect } from '../effects.ts';
import { ProtocolSheet } from '../game/Protocol.tsx';
import { fieldLabel, gameReducer } from '../gameActions.ts';
import { useSettings } from '../settings.tsx';

const UNDO_WINDOW_MS = 10_000;

export function MatchEndScreen({
  state,
  colors,
  onFinalize,
  onUndo,
  onHome,
  onRematch,
}: {
  state: MatchState;
  colors: Record<string, string>;
  onFinalize: () => Promise<void> | void;
  onUndo: (undone: MatchState) => void;
  onHome: () => void;
  onRematch: () => void;
}) {
  const settings = useSettings();
  const [undoVisible, setUndoVisible] = useState(true);
  const [protocol, setProtocol] = useState(false);
  const finalized = useRef(false);
  const undone = useRef(false);

  const finalize = async () => {
    if (finalized.current || undone.current) return;
    finalized.current = true;
    setUndoVisible(false);
    await onFinalize();
  };
  const finalizeRef = useRef(finalize);
  finalizeRef.current = finalize;

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    playEffect('win');
    const t = window.setTimeout(() => void finalizeRef.current(), UNDO_WINDOW_MS);
    return () => {
      mounted.current = false;
      window.clearTimeout(t);
      // Lämnas vyn sparas matchen direkt (fördröjt så att StrictMode-ommontering inte räknas).
      window.setTimeout(() => {
        if (!mounted.current) void finalizeRef.current();
      }, 0);
    };
  }, []);

  const rows = useMemo(() => {
    const list = state.players.map((p) => ({ p, s: playerStats(p) }));
    list.sort((a, b) => b.p.total - a.p.total);
    return list.map((r) => ({ ...r, place: list.findIndex((x) => x.p.total === r.p.total) + 1 }));
  }, [state]);

  const winners = state.players.filter((p) => state.winners.includes(p.id));
  const best = winners[0]?.total ?? 0;

  const highlights = useMemo(() => {
    const out: string[] = [];
    const sh = state.players
      .map((p) => ({ n: p.name, c: p.rounds.filter((r) => r.shanghai).length }))
      .filter((x) => x.c > 0)
      .map((x) => `${x.n} ×${x.c}`);
    if (sh.length) out.push(`Shanghai: ${sh.join(', ')}`);
    const st = state.players
      .map((p) => ({ n: p.name, r: p.rounds.find((r) => r.input.kind === 'stege') }))
      .filter((x) => x.r && x.r.score > 0)
      .sort((a, b) => b.r!.score - a.r!.score)[0];
    if (st) out.push(`Stege: ${st.n} ${st.r!.score} p`);
    let bestRound: { n: string; score: number; text: string } | null = null;
    for (const p of state.players) {
      for (const r of p.rounds) {
        if (!bestRound || r.score > bestRound.score) {
          bestRound = { n: p.name, score: r.score, text: `${fieldLabel(r.field)}${r.shanghai ? ', Shanghai' : ''}` };
        }
      }
    }
    if (bestRound && bestRound.score > 0) out.push(`Bästa runda: ${bestRound.n} ${bestRound.score} p (${bestRound.text})`);
    return out;
  }, [state]);

  const rain = useMemo(() => {
    const palette = [...state.players.map((p) => colors[p.id] ?? '#F2C14E'), '#F2C14E'];
    return Array.from({ length: 24 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 600,
      color: palette[i % palette.length]!,
    }));
  }, [state, colors]);
  const [showRain, setShowRain] = useState(() => motionEnabled(settings));
  useEffect(() => {
    if (!showRain) return;
    const t = window.setTimeout(() => setShowRain(false), 3200);
    return () => window.clearTimeout(t);
  }, [showRain]);

  return (
    <main className="screen end">
      {undoVisible && (
        <button
          type="button"
          className="text-btn end-undo"
          onClick={() => {
            undone.current = true;
            onUndo(gameReducer(state, { type: 'undo' }));
          }}
        >
          ↶ Ångra sista rundan
        </button>
      )}
      <h1 className="end-title">Matchen är slut</h1>
      <div className={`winner ${motionEnabled(settings) ? 'bounce' : ''}`} data-testid="winner">
        {winners.length > 1 ? (
          <p className="winner-name">
            <Crown size={28} label="vinnare" /> DELAD VINST – {winners.map((w) => w.name).join(' och ')}, {best} p
          </p>
        ) : (
          <>
            <p className="winner-name">
              <Crown size={28} label="vinnare" /> {winners[0]?.name.toUpperCase()} VANN <Crown size={28} label="" />
            </p>
            <p className="winner-score num">{best} p</p>
          </>
        )}
      </div>
      <table className="end-table">
        <thead>
          <tr>
            <th className="c-place">Plac</th>
            <th className="c-name">Spelare</th>
            <th className="c-num">Poäng</th>
            <th className="c-num">Snitt</th>
            <th className="c-num">MPR</th>
            <th className="c-num">%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ p, s, place }) => (
            <tr key={p.id}>
              <td className="num c-place">{place}.</td>
              <td className="c-name" style={{ borderLeftColor: colors[p.id] }}>
                <span className="end-name">
                  <PlayerDot color={colors[p.id] ?? 'var(--pc-1)'} />
                  <span className="end-name-text">{p.name}</span>
                  {state.winners.includes(p.id) && <Crown label="vinnare" />}
                </span>
              </td>
              <td className="c-num">
                <strong>{p.total}</strong>
              </td>
              <td className="c-num">{formatAverage(s.average)}</td>
              <td className="c-num">{formatMpr(s.mpr)}</td>
              <td className="c-num">{formatWholePercent(s.hitPercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="highlights">
        {highlights.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
      <button type="button" className="big-btn short" onClick={() => setProtocol(true)}>
        Visa protokoll
      </button>
      <div className="btn-row end-actions">
        <button
          type="button"
          className="big-btn"
          onClick={async () => {
            await finalize();
            onHome();
          }}
        >
          Till start
        </button>
        <button
          type="button"
          className="big-btn primary"
          onClick={async () => {
            await finalize();
            onRematch();
          }}
        >
          Revansch
        </button>
      </div>
      {showRain && (
        <div className="fx-rain" aria-hidden="true">
          {rain.map((r, i) => (
            <span key={i} style={{ left: `${r.left}%`, animationDelay: `${r.delay}ms`, background: r.color }} />
          ))}
        </div>
      )}
      {protocol && <ProtocolSheet state={state} colors={colors} onClose={() => setProtocol(false)} />}
      <div className="sr-only" aria-live="polite">
        {winners.length > 1 ? 'Delad vinst' : `${winners[0]?.name ?? ''} vann med ${best} poäng`}
      </div>
    </main>
  );
}
