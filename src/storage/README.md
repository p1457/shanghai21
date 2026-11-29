# src/storage

Lagring i IndexedDB (via `idb`) och statistik. UI:t importerar bara från `index.ts`.

- `db.ts`: schema (`DB_VERSION`) och `upgradeDatabase` med en lista av migreringar. Stores: `players`, `matches` (avslutade, index `byFinishedAt`) och `kv` (`settings`, `activeMatch`).
- `players.ts`: max 8 aktiva, unika namn (1–12 tecken). Spelare med historik arkiveras i stället för att raderas. Spelare i den pågående matchen kan inte tas bort.
- `matches.ts`: pågående match (en put per pil), historik och inställningar. `finishMatch` validerar med `replay` från `src/game`.
- `stats.ts`: all statistik räknas om från rådata (`setup` + `events`). Trasiga poster hoppas över.
  - Vinster och vinstprocent räknas bara i matcher med minst 2 spelare. Delad vinst ger vinst till alla vinnarna.
  - `avgScore` är snittet av matchtotalerna och `avgPerRound` är poäng per runda.
  - Stegeförsök är rundor som har kastats som stege. En struken stege räknas inte.
  - Inbördes möten gäller matcher med minst 2 spelare där båda var med. Den med högst totalpoäng vinner mötet.
- `backup.ts`: export till JSON (`formatVersion`) och import, som först validerar allt och sedan ersätter all data i en transaktion.
