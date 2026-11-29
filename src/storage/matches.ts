// Pågående match, historik och inställningar.
import { replay, type MatchState } from '../game/index.ts';
import { getDb, KV_ACTIVE_MATCH, KV_SETTINGS } from './db.ts';
import { DEFAULT_SETTINGS, type SavedMatch, type Settings } from './types.ts';

// ---------- Inställningar ----------

export async function getSettings(): Promise<Settings> {
  const stored = (await (await getDb()).get('kv', KV_SETTINGS)) as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(s: Settings): Promise<void> {
  await (await getDb()).put('kv', { ...s }, KV_SETTINGS);
}

// ---------- Pågående match ----------

export async function getActiveMatch(): Promise<SavedMatch | null> {
  const m = (await (await getDb()).get('kv', KV_ACTIVE_MATCH)) as SavedMatch | undefined;
  return m ?? null;
}

/** Anropas efter varje pil: en enda put, ingen omräkning. */
export async function saveActiveMatch(m: SavedMatch): Promise<void> {
  await (await getDb()).put('kv', m, KV_ACTIVE_MATCH);
}

export async function discardActiveMatch(): Promise<void> {
  await (await getDb()).delete('kv', KV_ACTIVE_MATCH);
}

// ---------- Historik ----------

/** Räknar om matchen med spellogiken och kräver att den är giltig och slutspelad. */
export function validateFinished(m: SavedMatch): MatchState {
  let state: MatchState;
  try {
    state = replay(m.setup, m.events);
  } catch (e) {
    throw new Error(`Matchen är ogiltig: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!state.finished) throw new Error('Matchen är inte färdigspelad.');
  return state;
}

/** Validerar och flyttar matchen till historiken. Tar bort den som pågående match. */
export async function finishMatch(m: SavedMatch): Promise<void> {
  validateFinished(m);
  const now = Date.now();
  const saved: SavedMatch = { ...m, finishedAt: m.finishedAt ?? now, updatedAt: Math.max(m.updatedAt, m.finishedAt ?? now) };
  const db = await getDb();
  const tx = db.transaction(['matches', 'kv'], 'readwrite');
  await tx.objectStore('matches').put(saved);
  const kv = tx.objectStore('kv');
  const active = (await kv.get(KV_ACTIVE_MATCH)) as SavedMatch | undefined;
  if (!active || active.id === m.id) await kv.delete(KV_ACTIVE_MATCH);
  await tx.done;
}

/** Avslutade matcher, nyast först. */
export async function listMatches(): Promise<SavedMatch[]> {
  const all = await (await getDb()).getAllFromIndex('matches', 'byFinishedAt');
  return all.reverse();
}

export async function deleteMatch(id: string): Promise<void> {
  await (await getDb()).delete('matches', id);
}

/** Raderar all data (spelare, matcher, inställningar och pågående match). Tillägg. */
export async function clearAllData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['players', 'matches', 'kv'], 'readwrite');
  await Promise.all([tx.objectStore('players').clear(), tx.objectStore('matches').clear(), tx.objectStore('kv').clear()]);
  await tx.done;
}

export async function requestPersistence(): Promise<boolean> {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!storage || typeof storage.persist !== 'function') return false;
    if (typeof storage.persisted === 'function' && (await storage.persisted())) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}
