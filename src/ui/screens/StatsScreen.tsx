import { useEffect, useMemo, useState } from 'react';
import { SECTIONS, formatAverage, formatMpr, formatPercent } from '../../game/index.ts';
import { formatDate, formatInt, formatWholePercent } from '../colors.ts';
import { PlayerDot, TopBar } from '../components/common.tsx';
import * as data from '../data.ts';
import type { HeadToHead, PlayerStatsSummary, ProgressPoint } from '../data.ts';

type Tab = 'spelare' | 'topplista' | 'inbordes' | 'utveckling';
const TABS: { id: Tab; label: string }[] = [
  { id: 'spelare', label: 'Spelare' },
  { id: 'topplista', label: 'Topplista' },
  { id: 'inbordes', label: 'Inbördes' },
  { id: 'utveckling', label: 'Utveckl.' },
];

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label muted">{label}</span>
      <span className="kpi-value num">{value}</span>
    </div>
  );
}

function PlayerTab({ players, colors }: { players: PlayerStatsSummary[]; colors: Record<string, string> }) {
  const [sel, setSel] = useState(players[0]?.playerId ?? '');
  const s = players.find((p) => p.playerId === sel) ?? players[0];
  if (!s) return <p className="muted">Ingen statistik än. Spela en match först.</p>;
  return (
    <>
      <div className="chips scroll-x">
        {players.map((p) => (
          <button
            key={p.playerId}
            type="button"
            className={`chip-btn ${p.playerId === s.playerId ? 'on' : ''}`}
            aria-pressed={p.playerId === s.playerId}
            onClick={() => setSel(p.playerId)}
          >
            <PlayerDot color={colors[p.playerId] ?? 'var(--pc-1)'} /> {p.name}
          </button>
        ))}
      </div>
      <div className="kpi-grid">
        <Kpi label="Matcher" value={String(s.matches)} />
        <Kpi label="Vinster" value={`${s.wins} (${formatWholePercent(s.winRate)})`} />
        <Kpi label="Snittpoäng" value={formatInt(s.avgScore)} />
        <Kpi label="Bästa match" value={formatInt(s.bestScore)} />
        <Kpi label="MPR" value={formatMpr(s.mpr)} />
        <Kpi label="Träff %" value={formatPercent(s.hitPercent)} />
        <Kpi label="Shanghai" value={String(s.shanghais)} />
        <Kpi label="Bästa stege" value={s.bestStege === null ? '–' : `${s.bestStege} p`} />
        <Kpi label="Snitt per runda" value={formatAverage(s.avgPerRound)} />
      </div>
      <h2 className="section-title">Träff % per siffra</h2>
      <ul className="bars">
        {SECTIONS.map((n) => {
          const v = s.perNumber[n]?.hitPercent ?? null;
          return (
            <li key={n} className="bar-row">
              <span className="bar-label num">{n}</span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, v ?? 0))}%` }} />
              </span>
              <span className="bar-value num">{formatWholePercent(v)}</span>
            </li>
          );
        })}
        <li className="bar-row">
          <span className="bar-label">St</span>
          <span className="bar-track" aria-hidden="true">
            <span className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, s.stege.successRate ?? 0))}%` }} />
          </span>
          <span className="bar-value num">{formatWholePercent(s.stege.successRate)} lyckade</span>
        </li>
      </ul>
    </>
  );
}

type SortKey = 'wins' | 'winRate' | 'avgScore' | 'bestScore' | 'mpr' | 'hitPercent';
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'wins', label: 'Vinster' },
  { id: 'winRate', label: 'Vinst-%' },
  { id: 'avgScore', label: 'Snittpoäng' },
  { id: 'bestScore', label: 'Bästa match' },
  { id: 'mpr', label: 'MPR' },
  { id: 'hitPercent', label: 'Träff %' },
];

function fmtSort(k: SortKey, p: PlayerStatsSummary): string {
  switch (k) {
    case 'wins':
      return String(p.wins);
    case 'winRate':
      return formatWholePercent(p.winRate);
    case 'avgScore':
      return formatInt(p.avgScore);
    case 'bestScore':
      return formatInt(p.bestScore);
    case 'mpr':
      return formatMpr(p.mpr);
    case 'hitPercent':
      return formatPercent(p.hitPercent);
  }
}

function LeaderboardTab({ players, colors }: { players: PlayerStatsSummary[]; colors: Record<string, string> }) {
  const [key, setKey] = useState<SortKey>('wins');
  const sorted = [...players].sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
  const top = (f: (p: PlayerStatsSummary) => number | null) =>
    [...players].filter((p) => (f(p) ?? 0) > 0).sort((a, b) => (f(b) ?? 0) - (f(a) ?? 0))[0];
  const high = top((p) => p.bestScore);
  const sh = top((p) => p.shanghais);
  const st = top((p) => p.bestStege);
  if (players.length === 0) return <p className="muted">Ingen statistik än.</p>;
  return (
    <>
      <label className="field inline">
        <span>Sortera efter</span>
        <select value={key} onChange={(e) => setKey(e.target.value as SortKey)}>
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <table className="data-table">
        <thead>
          <tr>
            <th>Plac</th>
            <th className="c-name">Spelare</th>
            <th className="c-num">{SORTS.find((s) => s.id === key)!.label}</th>
            <th className="c-num">Matcher</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p, i) => (
            <tr key={p.playerId}>
              <td className="num">{i + 1}.</td>
              <td className="c-name" style={{ borderLeftColor: colors[p.playerId] }}>
                <PlayerDot color={colors[p.playerId] ?? 'var(--pc-1)'} /> {p.name}
              </td>
              <td className="c-num">
                <strong>{fmtSort(key, p)}</strong>
              </td>
              <td className="c-num">{p.matches}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="highlights">
        {high && <li>Högsta match: {high.name} {high.bestScore} p</li>}
        {sh && <li>Flest Shanghai: {sh.name} ×{sh.shanghais}</li>}
        {st && <li>Längsta stege: {st.name} {st.bestStege} p</li>}
      </ul>
    </>
  );
}

function HeadToHeadTab({ players, colors }: { players: PlayerStatsSummary[]; colors: Record<string, string> }) {
  const [a, setA] = useState(players[0]?.playerId ?? '');
  const [b, setB] = useState(players[1]?.playerId ?? '');
  const [h2h, setH2h] = useState<HeadToHead | null>(null);
  const [matrix, setMatrix] = useState<Record<string, HeadToHead>>({});

  useEffect(() => {
    if (!a || !b || a === b) {
      setH2h(null);
      return;
    }
    let c = false;
    void data.getHeadToHead(a, b).then((r) => !c && setH2h(r));
    return () => {
      c = true;
    };
  }, [a, b]);

  useEffect(() => {
    let c = false;
    (async () => {
      const out: Record<string, HeadToHead> = {};
      for (const x of players) for (const y of players) if (x.playerId < y.playerId) out[`${x.playerId}|${y.playerId}`] = await data.getHeadToHead(x.playerId, y.playerId);
      if (!c) setMatrix(out);
    })().catch(() => undefined);
    return () => {
      c = true;
    };
  }, [players]);

  if (players.length < 2) return <p className="muted">Minst två spelare med matcher behövs.</p>;
  const name = (id: string) => players.find((p) => p.playerId === id)?.name ?? '';
  const cell = (x: string, y: string) => {
    if (x === y) return '–';
    const r = x < y ? matrix[`${x}|${y}`] : matrix[`${y}|${x}`];
    if (!r) return '…';
    const w = x < y ? r.winsA : r.winsB;
    const l = x < y ? r.winsB : r.winsA;
    return `${w}–${l}`;
  };

  return (
    <>
      <div className="btn-row">
        <label className="field">
          <span>Spelare A</span>
          <select value={a} onChange={(e) => setA(e.target.value)}>
            {players.map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Spelare B</span>
          <select value={b} onChange={(e) => setB(e.target.value)}>
            {players.map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {a === b ? (
        <p className="muted">Välj två olika spelare.</p>
      ) : (
        h2h && (
          <div className="h2h">
            <p className="h2h-names">
              <PlayerDot color={colors[a] ?? 'var(--pc-1)'} /> {name(a)} vs <PlayerDot color={colors[b] ?? 'var(--pc-2)'} /> {name(b)}
            </p>
            <p className="h2h-score num">
              {h2h.winsA} – {h2h.winsB} <span className="muted">({h2h.matches} möten{h2h.draws ? `, ${h2h.draws} oavgjorda` : ''})</span>
            </p>
            {h2h.avgScoreA !== undefined && (
              <p>
                Snitt i mötena: {formatInt(h2h.avgScoreA)} / {formatInt(h2h.avgScoreB)}
              </p>
            )}
            {h2h.recent && h2h.recent.length > 0 && (
              <p>
                Senaste ({name(a)}): {h2h.recent.slice(0, 5).map((r) => (r === 'A' ? 'V' : r === 'B' ? 'F' : 'O')).join(' ')}
              </p>
            )}
          </div>
        )
      )}
      <h2 className="section-title">Alla möten (vinster–förluster)</h2>
      <div className="scroll-x">
        <table className="data-table matrix">
          <thead>
            <tr>
              <th />
              {players.map((p) => (
                <th key={p.playerId}>{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((x) => (
              <tr key={x.playerId}>
                <th scope="row">{x.name}</th>
                {players.map((y) => (
                  <td key={y.playerId} className="num">
                    {cell(x.playerId, y.playerId)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

type Metric = 'score' | 'avg5' | 'mpr' | 'hit';
const METRICS: { id: Metric; label: string }[] = [
  { id: 'score', label: 'Poäng' },
  { id: 'avg5', label: 'Snitt (5)' },
  { id: 'mpr', label: 'MPR' },
  { id: 'hit', label: 'Träff %' },
];
const MARKERS = ['●', '■', '▲', '◆', '▼', '★', '✚', '✖'];

function markerPath(i: number, x: number, y: number): string {
  const r = 5;
  switch (i % 8) {
    case 0:
      return `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`;
    case 1:
      return `M ${x - r} ${y - r} h ${2 * r} v ${2 * r} h ${-2 * r} Z`;
    case 2:
      return `M ${x} ${y - r - 1} L ${x + r + 1} ${y + r} L ${x - r - 1} ${y + r} Z`;
    case 3:
      return `M ${x} ${y - r - 1} L ${x + r + 1} ${y} L ${x} ${y + r + 1} L ${x - r - 1} ${y} Z`;
    case 4:
      return `M ${x} ${y + r + 1} L ${x + r + 1} ${y - r} L ${x - r - 1} ${y - r} Z`;
    case 5: {
      const pts: string[] = [];
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? r * 0.5 : r + 1;
        const a = (-90 + k * 36) * (Math.PI / 180);
        pts.push(`${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`);
      }
      return `M ${pts.join(' L ')} Z`;
    }
    case 6:
      return `M ${x - 2} ${y - r} h 4 v 3 h 3 v 4 h -3 v 3 h -4 v -3 h -3 v -4 h 3 Z`;
    default:
      return `M ${x - r} ${y - r + 1.5} l 1.5 -1.5 l ${r - 1.5} ${r - 1.5} l ${r - 1.5} ${-(r - 1.5)} l 1.5 1.5 l ${-(r - 1.5)} ${r - 1.5} l ${r - 1.5} ${r - 1.5} l -1.5 1.5 l ${-(r - 1.5)} ${-(r - 1.5)} l ${-(r - 1.5)} ${r - 1.5} l -1.5 -1.5 l ${r - 1.5} ${-(r - 1.5)} Z`;
  }
}

function metricValues(pts: ProgressPoint[], m: Metric): (number | null)[] {
  if (m === 'score') return pts.map((p) => p.score);
  if (m === 'mpr') return pts.map((p) => p.mpr);
  if (m === 'hit') return pts.map((p) => p.hitPercent);
  return pts.map((_, i) => {
    const w = pts.slice(Math.max(0, i - 4), i + 1);
    return w.reduce((s, p) => s + p.score, 0) / w.length;
  });
}

function fmtMetric(m: Metric, v: number | null): string {
  if (m === 'mpr') return formatMpr(v);
  if (m === 'hit') return formatPercent(v);
  if (m === 'avg5') return formatAverage(v);
  return formatInt(v);
}

function ProgressTab({ players, colors }: { players: PlayerStatsSummary[]; colors: Record<string, string> }) {
  const [series, setSeries] = useState<Record<string, ProgressPoint[]>>({});
  const [on, setOn] = useState<string[]>(() => players.slice(0, 4).map((p) => p.playerId));
  const [metric, setMetric] = useState<Metric>('score');
  const [asTable, setAsTable] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  useEffect(() => {
    let c = false;
    Promise.all(players.map(async (p) => [p.playerId, await data.getProgress(p.playerId)] as const))
      .then((list) => !c && setSeries(Object.fromEntries(list)))
      .catch(() => undefined);
    return () => {
      c = true;
    };
  }, [players]);

  const W = 380;
  const H = 240;
  const pad = { l: 40, r: 78, t: 12, b: 28 };
  const shown = players.map((p, idx) => ({ p, idx })).filter(({ p }) => on.includes(p.playerId));
  const lines = shown.map(({ p, idx }) => {
    const pts = series[p.playerId] ?? [];
    return { p, idx, pts, vals: metricValues(pts, metric) };
  });
  const maxN = Math.max(1, ...lines.map((l) => l.pts.length));
  const all = lines.flatMap((l) => l.vals.filter((v): v is number => v !== null));
  const yMax = all.length ? Math.max(...all) : 1;
  const yMin = all.length ? Math.min(0, ...all) : 0;
  const niceMax = yMax <= 0 ? 1 : yMax * 1.1;
  const sx = (i: number) => pad.l + (maxN <= 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (maxN - 1));
  const sy = (v: number) => pad.t + (1 - (v - yMin) / (niceMax - yMin)) * (H - pad.t - pad.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * (niceMax - yMin));
  // Namnetiketter i högermarginalen, förskjutna så att de inte överlappar varandra.
  const labels = lines
    .map((l) => {
      let lastIdx = -1;
      l.vals.forEach((v, i) => v !== null && (lastIdx = i));
      if (lastIdx < 0) return null;
      const name = l.p.name.length > 9 ? `${l.p.name.slice(0, 8)}…` : l.p.name;
      return { id: l.p.playerId, name, px: sx(lastIdx), py: sy(l.vals[lastIdx]!), y: sy(l.vals[lastIdx]!) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) labels[i]!.y = Math.max(labels[i]!.y, labels[i - 1]!.y + 13);
  const overflow = labels.length ? labels[labels.length - 1]!.y - (H - pad.b) : 0;
  if (overflow > 0) for (const lb of labels) lb.y = Math.max(pad.t, lb.y - overflow);
  const labelX = W - pad.r + 10;

  if (players.length === 0) return <p className="muted">Ingen statistik än.</p>;
  return (
    <>
      <div className="chips scroll-x">
        {players.map((p, idx) => {
          const sel = on.includes(p.playerId);
          return (
            <button
              key={p.playerId}
              type="button"
              className={`chip-btn ${sel ? 'on' : ''}`}
              aria-pressed={sel}
              onClick={() => setOn((o) => (sel ? o.filter((x) => x !== p.playerId) : [...o, p.playerId]))}
            >
              <span aria-hidden="true" style={{ color: colors[p.playerId] }}>
                {MARKERS[idx % 8]}
              </span>{' '}
              {p.name}
            </button>
          );
        })}
      </div>
      <div className="segmented" role="radiogroup" aria-label="Mätvärde">
        {METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={metric === m.id}
            className={metric === m.id ? 'on' : ''}
            onClick={() => setMetric(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {asTable ? (
        <div className="scroll-x">
          <table className="data-table">
            <thead>
              <tr>
                <th>Match</th>
                {lines.map((l) => (
                  <th key={l.p.playerId}>{l.p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: maxN }, (_, i) => (
                <tr key={i}>
                  <td className="num">{i + 1}</td>
                  {lines.map((l) => (
                    <td key={l.p.playerId} className="num">
                      {l.pts[i] ? `${fmtMetric(metric, l.vals[i] ?? null)} (${formatDate(l.pts[i]!.date)})` : '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="chart-wrap" onClick={() => setTip(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Utveckling, ${METRICS.find((m) => m.id === metric)!.label}`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} className="grid" />
                <text x={pad.l - 6} y={sy(t)} textAnchor="end" dominantBaseline="central" className="axis">
                  {fmtMetric(metric, t)}
                </text>
              </g>
            ))}
            <text x={(W - pad.r + pad.l) / 2} y={H - 6} textAnchor="middle" className="axis">
              Match nr (1–{maxN})
            </text>
            {lines.map((l) => {
              const color = colors[l.p.playerId] ?? 'var(--pc-1)';
              const pts = l.vals.map((v, i) => (v === null ? null : { x: sx(i), y: sy(v), v, i })).filter((p): p is NonNullable<typeof p> => !!p);
              return (
                <g key={l.p.playerId}>
                  <polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={2} />
                  {pts.map((p) => (
                    <g key={p.i}>
                      <path d={markerPath(l.idx, p.x, p.y)} fill={color} stroke="var(--c-surface)" strokeWidth={1.5} />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={12}
                        fill="transparent"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTip({
                            x: p.x,
                            y: p.y,
                            text: `${l.p.name}: ${fmtMetric(metric, p.v)} · ${formatDate(l.pts[p.i]!.date)}`,
                          });
                        }}
                      />
                    </g>
                  ))}
                </g>
              );
            })}
            {labels.map((lb) => (
              <g key={lb.id}>
                <line x1={lb.px + 7} y1={lb.py} x2={labelX - 3} y2={lb.y} className="leader" />
                <text x={labelX} y={lb.y} dominantBaseline="central" className="end-label">
                  {lb.name}
                </text>
              </g>
            ))}
          </svg>
          {tip && (
            <div className="chart-tip" style={{ left: `${(tip.x / W) * 100}%`, top: `${(tip.y / H) * 100}%` }} role="status">
              {tip.text}
            </div>
          )}
        </div>
      )}
      <button type="button" className="big-btn short" onClick={() => setAsTable((t) => !t)}>
        {asTable ? 'Visa som diagram' : 'Visa som tabell'}
      </button>
    </>
  );
}

export function StatsScreen({ colors, onBack }: { colors: Record<string, string>; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('spelare');
  const [players, setPlayers] = useState<PlayerStatsSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    data
      .getLeaderboard()
      .then((l) => setPlayers(l.filter((p) => p.matches > 0)))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const content = useMemo(() => {
    if (error) return <p className="error-text">! {error}</p>;
    if (!players) return <p className="muted">Laddar …</p>;
    switch (tab) {
      case 'spelare':
        return <PlayerTab players={players} colors={colors} />;
      case 'topplista':
        return <LeaderboardTab players={players} colors={colors} />;
      case 'inbordes':
        return <HeadToHeadTab players={players} colors={colors} />;
      case 'utveckling':
        return <ProgressTab players={players} colors={colors} />;
    }
  }, [tab, players, colors, error]);

  return (
    <main className="screen stats">
      <TopBar title="Statistik" onBack={onBack} />
      <div className="segmented tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'on' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="screen-body">{content}</div>
    </main>
  );
}
