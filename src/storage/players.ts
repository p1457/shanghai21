// Spelarprofiler: max 8 aktiva, arkivering i stället för radering vid historik.
import { MAX_PLAYERS } from '../game/index.ts';
import { getDb, KV_ACTIVE_MATCH } from './db.ts';
import type { PlayerProfile, SavedMatch } from './types.ts';

export const MAX_ACTIVE_PLAYERS = MAX_PLAYERS;
export const MAX_NAME_LENGTH = 12;

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const byCreated = (a: PlayerProfile, b: PlayerProfile) => a.createdAt - b.createdAt || a.name.localeCompare(b.name, 'sv');
const norm = (name: string) => name.trim().toLocaleLowerCase('sv');

export async function listPlayers(includeArchived = false): Promise<PlayerProfile[]> {
  const all = await (await getDb()).getAll('players');
  return all.filter((p) => includeArchived || !p.archived).sort(byCreated);
}

/** Kontrollerar namn och gränsen för aktiva spelare. Kastar Error med svensk text. */
export function checkPlayer(p: PlayerProfile, others: readonly PlayerProfile[]): void {
  const name = p.name.trim();
  if (name.length === 0) throw new Error('Namnet får inte vara tomt.');
  if (name.length > MAX_NAME_LENGTH) throw new Error(`Namnet får vara högst ${MAX_NAME_LENGTH} tecken.`);
  if (p.archived) return;
  const active = others.filter((o) => !o.archived && o.id !== p.id);
  if (active.some((o) => norm(o.name) === norm(name))) throw new Error(`Det finns redan en spelare som heter ${name}.`);
  if (active.length >= MAX_ACTIVE_PLAYERS) {
    throw new Error(`Det får finnas högst ${MAX_ACTIVE_PLAYERS} spelare. Ta bort en spelare först.`);
  }
}

/** Skapar (utan id eller med okänt id) eller uppdaterar en spelare. */
export async function savePlayer(
  p: Omit<PlayerProfile, 'id' | 'createdAt' | 'archived'> & Partial<PlayerProfile>,
): Promise<PlayerProfile> {
  const db = await getDb();
  const tx = db.transaction('players', 'readwrite');
  const all = await tx.store.getAll();
  const existing = p.id ? all.find((o) => o.id === p.id) : undefined;
  const profile: PlayerProfile = {
    id: p.id ?? newId(),
    name: p.name.trim(),
    color: p.color,
    createdAt: p.createdAt ?? existing?.createdAt ?? Date.now(),
    archived: p.archived ?? existing?.archived ?? false,
  };
  try {
    checkPlayer(profile, all);
  } catch (e) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw e;
  }
  await tx.store.put(profile);
  await tx.done;
  return profile;
}

function inMatch(m: SavedMatch | undefined, id: string): boolean {
  return !!m && m.setup.players.some((p) => p.id === id);
}

/**
 * Tar bort en spelare. Finns spelaren i historiken arkiveras den i stället.
 * Kastar Error om spelaren ingår i den pågående matchen.
 */
export async function deletePlayer(id: string): Promise<'deleted' | 'archived'> {
  const db = await getDb();
  const tx = db.transaction(['players', 'matches', 'kv'], 'readwrite');
  const active = (await tx.objectStore('kv').get(KV_ACTIVE_MATCH)) as SavedMatch | undefined;
  if (inMatch(active, id)) {
    tx.abort();
    await tx.done.catch(() => undefined);
    throw new Error('Spelaren är med i den pågående matchen och kan inte tas bort.');
  }
  const players = tx.objectStore('players');
  const profile = await players.get(id);
  let hasHistory = false;
  let cursor = await tx.objectStore('matches').openCursor();
  while (cursor && !hasHistory) {
    hasHistory = inMatch(cursor.value, id);
    if (!hasHistory) cursor = await cursor.continue();
  }
  let result: 'deleted' | 'archived';
  if (hasHistory) {
    if (profile && !profile.archived) await players.put({ ...profile, archived: true });
    result = 'archived';
  } else {
    await players.delete(id);
    result = 'deleted';
  }
  await tx.done;
  return result;
}
