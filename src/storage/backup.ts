// Export och import av all data som JSON-backup.
import { replay } from '../game/index.ts';
import { getDb, KV_ACTIVE_MATCH, KV_SETTINGS } from './db.ts';
import { validateFinished } from './matches.ts';
import { checkPlayer } from './players.ts';
import { DEFAULT_SETTINGS, type ImportResult, type PlayerProfile, type SavedMatch, type Settings } from './types.ts';

export const BACKUP_APP = 'shanghai21';
export const FORMAT_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: number;
  players: PlayerProfile[];
  settings: Settings;
  matches: SavedMatch[];
  activeMatch: SavedMatch | null;
}

export async function exportData(): Promise<string> {
  const db = await getDb();
  const tx = db.transaction(['players', 'matches', 'kv'], 'readonly');
  const [players, matches, settings, activeMatch] = await Promise.all([
    tx.objectStore('players').getAll(),
    tx.objectStore('matches').index('byFinishedAt').getAll(),
    tx.objectStore('kv').get(KV_SETTINGS) as Promise<Partial<Settings> | undefined>,
    tx.objectStore('kv').get(KV_ACTIVE_MATCH) as Promise<SavedMatch | undefined>,
  ]);
  await tx.done;
  const file: BackupFile = {
    app: BACKUP_APP,
    formatVersion: FORMAT_VERSION,
    exportedAt: Date.now(),
    players,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    matches,
    activeMatch: activeMatch ?? null,
  };
  return JSON.stringify(file, null, 2);
}

// ---------- Validering ----------

const INVALID = 'Filen är ingen giltig backup från Shanghai 21';
const fail = (detail: string): never => {
  throw new Error(`${INVALID}: ${detail}.`);
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

function parsePlayer(v: unknown, i: number): PlayerProfile {
  if (!isObj(v) || !isStr(v.id) || v.id === '' || !isStr(v.name) || !isStr(v.color) || !isNum(v.createdAt) || typeof v.archived !== 'boolean') {
    return fail(`spelare ${i + 1} har fel format`);
  }
  return { id: v.id, name: v.name, color: v.color, createdAt: v.createdAt, archived: v.archived };
}

function parseSettings(v: unknown): Settings {
  if (v === undefined || v === null) return { ...DEFAULT_SETTINGS };
  if (!isObj(v)) return fail('inställningarna har fel format');
  const s: Settings = { ...DEFAULT_SETTINGS };
  if (v.theme === 'pub' || v.theme === 'ljust') s.theme = v.theme;
  for (const k of ['sound', 'effects', 'vibration', 'undoLeft', 'keepAwake'] as const) {
    if (typeof v[k] === 'boolean') s[k] = v[k];
  }
  return s;
}

function parseMatchShape(v: unknown, label: string): SavedMatch {
  if (
    !isObj(v) || !isStr(v.id) || v.id === '' || !isObj(v.setup) || !Array.isArray(v.setup.players) ||
    !Array.isArray(v.events) || !isNum(v.startedAt) || !isNum(v.updatedAt) ||
    !(v.finishedAt === null || isNum(v.finishedAt))
  ) {
    return fail(`${label} har fel format`);
  }
  return v as unknown as SavedMatch;
}

function parseFinished(v: unknown, i: number): SavedMatch {
  const m = parseMatchShape(v, `match ${i + 1}`);
  if (m.finishedAt === null) fail(`match ${i + 1} saknar sluttid`);
  try {
    validateFinished(m);
  } catch (e) {
    fail(`match ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
  }
  return m;
}

function parseActive(v: unknown): SavedMatch | null {
  if (v === undefined || v === null) return null;
  const m = parseMatchShape(v, 'den pågående matchen');
  try {
    replay(m.setup, m.events);
  } catch (e) {
    fail(`den pågående matchen: ${e instanceof Error ? e.message : String(e)}`);
  }
  return m;
}

function unique(ids: readonly string[], what: string): void {
  if (new Set(ids).size !== ids.length) fail(`${what} har dubbla id`);
}

/** Tolkar och validerar en backup helt, utan att röra databasen. */
export function parseBackup(json: string): Omit<BackupFile, 'exportedAt' | 'app'> {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return fail('filen är inte JSON');
  }
  if (!isObj(data)) return fail('filen saknar innehåll');
  if (data.app !== undefined && data.app !== BACKUP_APP) fail('filen kommer från en annan app');
  if (!isNum(data.formatVersion) || !Number.isInteger(data.formatVersion) || data.formatVersion < 1) {
    fail('formatversion saknas');
  }
  if ((data.formatVersion as number) > FORMAT_VERSION) {
    throw new Error('Filen är skapad med en nyare version av Shanghai 21. Uppdatera appen och försök igen.');
  }
  if (!Array.isArray(data.players)) fail('spelarlistan saknas');
  if (!Array.isArray(data.matches)) fail('matchlistan saknas');

  const players = (data.players as unknown[]).map(parsePlayer);
  unique(players.map((p) => p.id), 'spelarlistan');
  const checked: PlayerProfile[] = [];
  for (const p of players) {
    try {
      checkPlayer(p, checked);
    } catch (e) {
      fail(`spelaren ${p.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
    checked.push(p);
  }

  const matches = (data.matches as unknown[]).map(parseFinished);
  unique(matches.map((m) => m.id), 'matchlistan');
  return {
    formatVersion: FORMAT_VERSION,
    players,
    settings: parseSettings(data.settings),
    matches,
    activeMatch: parseActive(data.activeMatch),
  };
}

/** Validerar filen och ersätter sedan ALL data. En ogiltig fil lämnar befintlig data orörd. */
export async function importData(json: string): Promise<ImportResult> {
  const data = parseBackup(json);
  const db = await getDb();
  const tx = db.transaction(['players', 'matches', 'kv'], 'readwrite');
  const players = tx.objectStore('players');
  const matches = tx.objectStore('matches');
  const kv = tx.objectStore('kv');
  await Promise.all([players.clear(), matches.clear(), kv.clear()]);
  await Promise.all([
    ...data.players.map((p) => players.put(p)),
    ...data.matches.map((m) => matches.put(m)),
    kv.put(data.settings, KV_SETTINGS),
    ...(data.activeMatch ? [kv.put(data.activeMatch, KV_ACTIVE_MATCH)] : []),
  ]);
  await tx.done;
  return { players: data.players.length, matches: data.matches.length };
}

export interface ImportPreview extends ImportResult {
  /** Senaste matchens sluttid, eller null om filen saknar matcher. */
  latestFinishedAt: number | null;
  hasActiveMatch: boolean;
}

/** Validerar filen och sammanfattar den för bekräftelsearket, utan att röra databasen. */
export function previewImport(json: string): ImportPreview {
  const data = parseBackup(json);
  const times = data.matches.map((m) => m.finishedAt ?? 0);
  return {
    players: data.players.length,
    matches: data.matches.length,
    latestFinishedAt: times.length === 0 ? null : Math.max(...times),
    hasActiveMatch: data.activeMatch !== null,
  };
}
