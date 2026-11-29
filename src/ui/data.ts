// Enda filen i UI:t som importerar src/storage. Alla skrivningar köas i ordning, så att
// saveActiveMatch aldrig kan hamna efter finishMatch/discardActiveMatch.
import * as storage from '../storage/index.ts';
import type { MatchState } from '../game/index.ts';
import type { SavedMatch } from '../storage/index.ts';

export type {
  HeadToHead,
  ImportPreview,
  PlayerProfile,
  PlayerStatsSummary,
  ProgressPoint,
  SavedMatch,
  Settings,
} from '../storage/index.ts';

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** Väntar tills alla köade skrivningar är klara. */
export function flushWrites(): Promise<void> {
  return queue.then(() => undefined);
}

export const DEFAULT_SETTINGS = storage.DEFAULT_SETTINGS;
export const MAX_NAME_LENGTH = storage.MAX_NAME_LENGTH;
export const MAX_ACTIVE_PLAYERS = storage.MAX_ACTIVE_PLAYERS;

export const requestPersistence = () => storage.requestPersistence().catch(() => false);
export const listPlayers = (includeArchived = false) => storage.listPlayers(includeArchived);
export const savePlayer = (p: Parameters<typeof storage.savePlayer>[0]) => enqueue(() => storage.savePlayer(p));
export const deletePlayer = (id: string) => enqueue(() => storage.deletePlayer(id));
export const getSettings = () => storage.getSettings();
export const saveSettings = (s: storage.Settings) => enqueue(() => storage.saveSettings(s));
export const getActiveMatch = () => storage.getActiveMatch();
export const discardActiveMatch = () => enqueue(() => storage.discardActiveMatch());
export const listMatches = () => storage.listMatches();
export const getPlayerStats = (id: string) => storage.getPlayerStats(id);
export const getLeaderboard = () => storage.getLeaderboard();
export const getHeadToHead = (a: string, b: string) => storage.getHeadToHead(a, b);
export const getProgress = (id: string) => storage.getProgress(id);
export const exportData = () => storage.exportData();
export const importData = (json: string) => enqueue(() => storage.importData(json));
export const previewImport = (json: string) => storage.previewImport(json);
export const clearAllData = () => enqueue(() => storage.clearAllData());

export function toSaved(base: SavedMatch, state: MatchState): SavedMatch {
  return { ...base, setup: state.setup, events: [...state.events], updatedAt: Date.now() };
}

export const saveActiveMatch = (m: SavedMatch) => enqueue(() => storage.saveActiveMatch(m));
export const finishMatch = (m: SavedMatch) => enqueue(() => storage.finishMatch(m));

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
