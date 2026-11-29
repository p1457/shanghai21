import { useState } from 'react';
import { ROUNDS_PER_PLAYER, type MatchState } from '../../game/index.ts';
import { Sheet } from '../components/common.tsx';

function Logo() {
  return (
    <svg className="logo-mark" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="46" fill="var(--c-surface-2)" stroke="var(--c-border)" strokeWidth="2" />
      <path d="M0 0 L-14 -44 A46 46 0 0 1 14 -44 Z" fill="var(--c-red)" />
      <path d="M0 0 L14 -44 A46 46 0 0 1 37 -27 Z" fill="var(--c-green)" />
      <path d="M0 0 L-37 -27 A46 46 0 0 1 -14 -44 Z" fill="var(--c-green)" />
      <circle r="9" fill="var(--c-red)" stroke="var(--c-on-fill)" strokeWidth="2" />
    </svg>
  );
}

export function StartScreen({
  active,
  onContinue,
  onNewMatch,
  onStats,
  onPlayers,
  onSettings,
}: {
  active: MatchState | null;
  onContinue: () => void;
  onNewMatch: (discardFirst: boolean) => void;
  onStats: () => void;
  onPlayers: () => void;
  onSettings: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const running = active && !active.finished ? active : null;
  return (
    <main className="screen start">
      <div className="start-logo">
        <Logo />
        <h1 className="logo-text">Shanghai 21</h1>
      </div>
      <div className="start-actions">
        {running && (
          <button type="button" className="big-btn primary tall" onClick={onContinue}>
            <span>▶ Fortsätt match</span>
            <small>
              Runda {running.roundNumber ?? ROUNDS_PER_PLAYER}/{ROUNDS_PER_PLAYER} ·{' '}
              {running.players.map((p) => p.name).join(', ')}
            </small>
          </button>
        )}
        <button
          type="button"
          className={`big-btn ${running ? '' : 'primary'}`}
          onClick={() => (running ? setConfirm(true) : onNewMatch(false))}
        >
          + Ny match
        </button>
        <div className="btn-row">
          <button type="button" className="big-btn" onClick={onStats}>
            Statistik
          </button>
          <button type="button" className="big-btn" onClick={onPlayers}>
            Spelare
          </button>
        </div>
        <button type="button" className="big-btn short" onClick={onSettings}>
          Inställningar
        </button>
      </div>
      {confirm && (
        <Sheet title="En match pågår" onClose={() => setConfirm(false)}>
          <p>Starta ny och avbryt den pågående? En avbruten match räknas inte i statistiken.</p>
          <div className="btn-row">
            <button type="button" className="big-btn" onClick={() => setConfirm(false)}>
              Avbryt
            </button>
            <button
              type="button"
              className="big-btn danger"
              onClick={() => {
                setConfirm(false);
                onNewMatch(true);
              }}
            >
              Starta ny
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
