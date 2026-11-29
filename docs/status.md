# Status och överlämning – Shanghai 21

Senast uppdaterad: 2026-11-29 (kväll). Användaren testar appen på jobbet 2026-11-30 och återkommer med feedback.

## Var allt finns
- **Live-app:** https://p1457.github.io/shanghai21/ (PWA, installeras via Chrome → "Lägg till på startskärmen")
- **Repo:** https://github.com/p1457/shanghai21 (publikt, gren `main`). Push till main → GitHub Actions kör lint + test + build och deployar till Pages.
- **Lokalt:** `C:\Peter\Kodning\projekt\WebApp_Shanghai_Yatzy`. Använd exakt de versalerna, annars hittar Playwright inga tester på Windows.

## Dokument (läs i den här ordningen)
1. `docs/krav.md` – alla beslut från användaren (sanningskälla).
2. `docs/regler.md` – formella regler och testfall T01–T75 (+T65b). Facit för spellogiken.
3. `docs/design.md` – designspec. Avsnitt 3.2b gäller S/D/T-kortet och Nästa, 3.3 den scrollbara resultattavlan.
4. `qa/rapport.md` – QA-rapporten (B1–B14, alla rättade).

## Kod
- `src/game/` – ren spellogik (reducer + händelselogg, poäng, stege, statistik). Inga React-beroenden.
- `src/storage/` – IndexedDB (spelare, inställningar, matcher, statistik, export/import).
- `src/ui/` – skärmar och spelvy. `src/styles/` – tokens och teman (Pub/Ljust).
- `e2e/` – Playwright (412×915, galaxy-s25-projekt). Skärmdumpar: `QA_SCREENS=1 npx playwright test e2e/qa.spec.ts -g skärmdumpar` (hamnar i `qa/screenshots/`, gitignorerad).

## Kommandon
`npm run dev` · `npm run lint` · `npm test` · `npm run build` · `npm run test:e2e`.
Kör `npm run build` före e2e och stoppa gamla `vite preview` på port 4173, annars testas ett gammalt bygge.

## Agentteamet
Definierat i `.claude/agents/`: projektledare, speldesigner, ux-designer, frontend, backend, qa-testare.

## Senaste ändringar (efter användarens första testmatch)
- Stegepoäng = summan av pilarna inkl. S/D/T; bull 25, bullseye 50. Miss i en förlängning ger 0 för hela stegen.
- Resultattavlan visar högst 5 rader, är scrollbar och centrerar den aktiva spelaren.
- En enspelarmatch räknas inte som vinst i statistiken (användarens beslut).
- Rutorna med lediga fält är borttagna.
- S/D/T-kortet ovanför siffrorna ligger kvar med vald siffra tills 3 pilar är inmatade, och har en "✕ Byt siffra"-knapp.
- Nästa-knappen (nedre högra hörnet) fyller resten av rundan med Miss. Den är avstängd i stegeläget (mitt beslut, inte bekräftat av användaren).

## Öppet / att följa upp
- Användarens feedback från testet 2026-11-30.
- Om "Byt siffra" (2 tryck) känns för omständligt: gör kortet lägre så att fler siffror syns bakom det.
- Med 1–2 spelare finns fortfarande en del tom yta i spelvyn (B14, delvis rättad).
- Vid 360 px bryts "STEGE · LÅST" på två rader (kosmetiskt).
- Otestat på riktig S25: ljud, vibration, Wake Lock, TalkBack, ljust tema i verklig miljö, 130 % textstorlek.
- `npm audit`: 4 medelallvarliga sårbarheter i byggverktyget (workbox via vite-plugin-pwa), påverkar inte appen.
- GitHub Actions varnar för att Node 20-actions fasas ut. Uppgradera action-versionerna vid tillfälle.
