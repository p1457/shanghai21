// IndexedDB-schema för Shanghai 21. All data ligger lokalt i telefonen.
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction, type StoreNames } from 'idb';
import type { PlayerProfile, SavedMatch, Settings } from './types.ts';

export const DB_NAME = 'shanghai21';
/** Höj vid schemaändring och lägg till ett steg i MIGRATIONS. */
export const DB_VERSION = 1;

export const KV_SETTINGS = 'settings';
export const KV_ACTIVE_MATCH = 'activeMatch';

export interface KvValues {
  [KV_SETTINGS]: Partial<Settings>;
  [KV_ACTIVE_MATCH]: SavedMatch;
}

export interface ShanghaiDB extends DBSchema {
  players: { key: string; value: PlayerProfile };
  /** Avslutade matcher (historiken). Rådata: setup + händelselogg. */
  matches: { key: string; value: SavedMatch; indexes: { byFinishedAt: number } };
  /** Enstaka poster: inställningar och pågående match. */
  kv: { key: string; value: KvValues[keyof KvValues] };
}

export type ShanghaiDatabase = IDBPDatabase<ShanghaiDB>;
type UpgradeTx = IDBPTransaction<ShanghaiDB, StoreNames<ShanghaiDB>[], 'versionchange'>;

/**
 * Migreringar i ordning. Steg i körs när databasen uppgraderas från en version < i + 1.
 * Ett steg får skapa/ta bort stores och index och skriva om data via `tx`.
 */
const MIGRATIONS: ((db: ShanghaiDatabase, tx: UpgradeTx) => void)[] = [
  // v1: grundschema.
  (db) => {
    db.createObjectStore('players', { keyPath: 'id' });
    const matches = db.createObjectStore('matches', { keyPath: 'id' });
    matches.createIndex('byFinishedAt', 'finishedAt');
    db.createObjectStore('kv');
  },
];

/** Uppgraderingsfunktionen: kör alla migreringar mellan oldVersion och newVersion. */
export function upgradeDatabase(db: ShanghaiDatabase, oldVersion: number, newVersion: number, tx: UpgradeTx): void {
  for (let v = oldVersion; v < newVersion && v < MIGRATIONS.length; v++) MIGRATIONS[v]!(db, tx);
}

let dbPromise: Promise<ShanghaiDatabase> | null = null;

export function getDb(): Promise<ShanghaiDatabase> {
  if (!dbPromise) {
    const p = openDB<ShanghaiDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, newVersion, tx) {
        upgradeDatabase(db, oldVersion, newVersion ?? DB_VERSION, tx);
      },
      blocking() {
        // En nyare version vill öppna databasen (t.ex. ny app-version i annan flik).
        void p.then((db) => db.close());
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    });
    p.catch(() => {
      dbPromise = null;
    });
    dbPromise = p;
  }
  return dbPromise;
}

/** Bara för tester: stänger och glömmer anslutningen. */
export async function closeDbForTests(): Promise<void> {
  const p = dbPromise;
  dbPromise = null;
  if (p) (await p).close();
}
