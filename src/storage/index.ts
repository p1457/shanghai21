// Lagring (IndexedDB) och statistik för Shanghai 21. Detta är kontraktet mot UI:t.
export {
  DEFAULT_SETTINGS,
  type HeadToHead,
  type ImportResult,
  type NumberStats,
  type PlayerProfile,
  type PlayerStatsSummary,
  type ProgressPoint,
  type SavedMatch,
  type Settings,
  type StegeStats,
} from './types.ts';
export { DB_VERSION } from './db.ts';
export { MAX_ACTIVE_PLAYERS, MAX_NAME_LENGTH, deletePlayer, listPlayers, savePlayer } from './players.ts';
export {
  clearAllData,
  deleteMatch,
  discardActiveMatch,
  finishMatch,
  getActiveMatch,
  getSettings,
  listMatches,
  requestPersistence,
  saveActiveMatch,
  saveSettings,
} from './matches.ts';
export { getHeadToHead, getLeaderboard, getPlayerStats, getProgress } from './stats.ts';
export { FORMAT_VERSION, exportData, importData, previewImport, type ImportPreview } from './backup.ts';
