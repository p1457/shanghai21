import { useState } from 'react';
import { MAX_PLAYERS } from '../../game/index.ts';
import { PLAYER_COLORS, colorIndex } from '../colors.ts';
import { ErrorText, PlayerDot, Sheet, TopBar } from '../components/common.tsx';
import * as data from '../data.ts';
import type { PlayerProfile } from '../data.ts';

function EditSheet({
  profile,
  profiles,
  onClose,
  onSaved,
}: {
  profile: PlayerProfile | null;
  profiles: PlayerProfile[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const others = profiles.filter((p) => p.id !== profile?.id);
  const taken = new Map(others.map((p, i) => [colorIndex(p.color, i), p.name]));
  const firstFree = PLAYER_COLORS.findIndex((_, i) => !taken.has(i));
  const [name, setName] = useState(profile?.name ?? '');
  const [color, setColor] = useState(profile ? colorIndex(profile.color) : Math.max(0, firstFree));
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Namnet får inte vara tomt.');
    if (others.some((p) => p.name.trim().toLocaleLowerCase('sv') === trimmed.toLocaleLowerCase('sv'))) {
      return setError(`Det finns redan en spelare som heter ${trimmed}.`);
    }
    try {
      await data.savePlayer({
        ...(profile ?? {}),
        name: trimmed,
        color: PLAYER_COLORS[color]!.hex,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const remove = async () => {
    if (!profile) return;
    try {
      await data.deletePlayer(profile.id);
      onSaved();
    } catch (e) {
      setConfirmDelete(false);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Sheet title={profile ? 'Ändra spelare' : 'Ny spelare'} onClose={onClose}>
      <label className="field">
        <span>Namn</span>
        <input
          type="text"
          value={name}
          maxLength={data.MAX_NAME_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          aria-invalid={error ? 'true' : undefined}
          data-testid="player-name"
        />
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <fieldset className="color-field">
        <legend>Färg</legend>
        <div className="color-grid">
          {PLAYER_COLORS.map((c, i) => {
            const takenBy = taken.get(i);
            const selected = color === i;
            return (
              <button
                key={c.hex}
                type="button"
                className={`color-swatch ${selected ? 'selected' : ''}`}
                style={{ background: c.hex }}
                disabled={!!takenBy}
                aria-pressed={selected}
                aria-label={`${c.name}${takenBy ? `, tagen av ${takenBy}` : ''}`}
                onClick={() => setColor(i)}
              >
                <span aria-hidden="true">{selected ? '✓' : takenBy ? takenBy.charAt(0).toUpperCase() : ''}</span>
              </button>
            );
          })}
        </div>
        <div className="color-names muted" aria-hidden="true">
          {PLAYER_COLORS.map((c) => (
            <span key={c.hex}>{c.name}</span>
          ))}
        </div>
      </fieldset>
      {confirmDelete ? (
        <div className="confirm-box">
          <p>Ta bort {profile?.name}? Statistiken ligger kvar i historiken.</p>
          <div className="btn-row">
            <button type="button" className="big-btn" onClick={() => setConfirmDelete(false)}>
              Avbryt
            </button>
            <button type="button" className="big-btn danger" onClick={() => void remove()}>
              Ta bort
            </button>
          </div>
        </div>
      ) : (
        <div className="btn-row">
          {profile ? (
            <button type="button" className="big-btn danger-text" onClick={() => setConfirmDelete(true)}>
              Ta bort
            </button>
          ) : (
            <button type="button" className="big-btn" onClick={onClose}>
              Avbryt
            </button>
          )}
          <button type="button" className="big-btn primary" onClick={() => void save()} data-testid="player-save">
            Spara
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function PlayersScreen({
  profiles,
  notice,
  onBack,
  onChanged,
}: {
  profiles: PlayerProfile[];
  notice: string | null;
  onBack: () => void;
  onChanged: () => Promise<void> | void;
}) {
  const [editing, setEditing] = useState<PlayerProfile | 'new' | null>(null);
  const full = profiles.length >= MAX_PLAYERS;
  return (
    <main className="screen">
      <TopBar title="Spelare" onBack={onBack} right={<span className="num">{profiles.length} / {MAX_PLAYERS}</span>} />
      <div className="screen-body">
        {notice && profiles.length === 0 && <p className="notice">{notice}</p>}
        <ul className="player-list">
          {profiles.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                className="player-row"
                style={{ borderLeftColor: PLAYER_COLORS[colorIndex(p.color, i)]!.hex }}
                onClick={() => setEditing(p)}
              >
                <PlayerDot color={PLAYER_COLORS[colorIndex(p.color, i)]!.hex} />
                <span className="player-row-name">{p.name}</span>
                <span className="muted">Ändra ›</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="big-btn" disabled={full} onClick={() => setEditing('new')}>
          + Lägg till spelare
        </button>
        {full && <p className="muted">Max 8 spelare</p>}
      </div>
      {editing && (
        <EditSheet
          profile={editing === 'new' ? null : editing}
          profiles={profiles}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void onChanged();
          }}
        />
      )}
    </main>
  );
}
