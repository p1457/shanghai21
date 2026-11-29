# QA-rapport – Shanghai 21

Datum: 2026-11-29. Oberoende QA mot `docs/regler.md` (facit), `docs/krav.md` och `docs/design.md`.
Testat på produktionsbygget (`npm run build` + `vite preview`, base `/shanghai21/`) i Chromium via Playwright,
med touch och mobilläge, och med `reducedMotion: 'reduce'`.

Skärmdumpar ligger i `qa/screenshots/` (filnamn nedan). `412-…` = 412×915, `360-…` = 360×800, följt av tema
(`pub`/`ljust`). `qa/screenshots/sheets/sheet-*.png` visar samma skärm i alla fyra varianterna bredvid varandra.
Skärmdumparna kan tas om med `QA_SCREENS=1 npx playwright test e2e/qa.spec.ts -g skärmdumpar`.

> Obs: `qa/screenshots/` står **inte** i `.gitignore` i dag. Skärmdumparna är inte commitade, men mappen bör
> läggas till i `.gitignore`.

## Sammanfattning

| # | Allvar | Bugg |
|---|---|---|
| B1 | Hög | 8 spelare: rundinfon ritas ovanpå sista raden i resultattavlan vid höjd ≤ 800 px (S25 i webbläsarflik, 360×800) |
| B2 | Medel | En rättning av en tidigare runda försvinner tyst om man sedan rättar en pil eller trycker "‹ Ändra pilar" |
| B3 | Medel | A15 bryts: en enspelarmatch ger 0 vinster i statistiken |
| B4 | Medel | Statistik: spelarchipsen krymper och namnen klipps i stället för att scrolla i sidled |
| B5 | Medel | Matchstart: skärmläsartexterna för dra-och-släpp är på engelska och läser upp uuid:n |
| B6 | Låg | Rättar man en pil på Stanna/Fortsätt-arket efter att Stege valts i fältvalet hamnar man i fältvalet igen |
| B7 | Låg | Toasten efter en runda täcker resultattavlan (och protokollet) i stället för att ligga ovanför nedre raden |
| B8 | Låg | Stanna/Fortsätt-arket krymper darttavlan till ca 140 px (ca 110 px vid 360) så att den inte går att läsa |
| B9 | Låg | För små träffytor: "+6 spelare" (77×24 px) och protokollets rättningsceller (48×32 px) |
| B10 | Låg | Utveckling: linjeetiketterna klipps i högerkanten och krockar med markörer |
| B11 | Låg | Matchslut vid 360 px: kolumnrubrikerna "POÄNG" och "SNITT" går ihop, långa namn bryts under färgpricken |
| B12 | Låg | Inställningar: "○ Ljust" i temaväljaren bryts på två rader |
| B13 | Låg | Ångra-etiketten vid turstart säger bara "Miss" när den ångrar föregående spelares automatiska runda |
| B14 | Låg | Med 1–4 spelare blir det ett stort tomt fält mellan resultattavlan och rundinfon |

Inga blockerande buggar hittades. All poängberäkning genom UI:t stämmer med facit.

---

## Buggar

### B1 – Hög: 8 spelare, rundinfon täcker sista spelarraden vid låg höjd

**Steg**
1. Skapa 8 spelare och starta en match med alla 8.
2. Visa spelvyn i 412×800 (S25 i en vanlig Chrome-flik med adressfält) eller 360×800.

**Förväntat:** Resultattavlan visar alla 8 rader utan överlapp och utan scroll (design 3.1). Inmatningsdelen
krymper, till exempel sifferknapparna, när höjden inte räcker.

**Faktiskt:** Raden "Mål: 1 · lägsta lediga · Runda: 0 p" ritas ovanpå sista spelarraden, så namn och poäng blir
oläsliga. Uppmätt överlapp: 30 px vid 412×800 och 360×800, 66 px vid 412×760 och 4 px vid 412×840–915 (där
syns det inte). Raderna har nått minimihöjden 30 px, men sifferrutnätet är kvar på full höjd. Felet syns i alla
lägen med rutnätet: normal inmatning, S/D/T-arket och strykningsarket. Vid 412×915 (installerad PWA) är det
inget problem.

**Skärmdumpar:** `360-pub-12-spel-8p.png`, `360-ljust-16-strykning-8p.png`, `extra-8p-412x800.png`,
`extra-8p-412x760.png`, `bug-8p-overlap-412x800.png`, `bug-8p-overlap-360x800.png`
**Test:** `layout › 8 spelare: sista raden i resultattavlan täcks inte i …` (test.fail)

### B2 – Medel: en rättad tidigare runda tappas när man rättar en pil i pågående runda

**Steg**
1. Starta en enspelarmatch. Kasta S20, M, M (20 förs in automatiskt, 20 p).
2. Kasta S5 (pil 1 i nästa runda).
3. Öppna Protokoll, tryck på cellen för 20, ändra pil 2 till T20 och spara. Totalen blir 80.
4. Tryck på pilplats 1 och rätta S5 till D5.

**Förväntat:** Totalen är kvar på 80, eftersom bara pil 1 i den pågående rundan har ändrats.

**Faktiskt:** Totalen går tillbaka till 20. Rättningen av runda 1 försvinner tyst. Orsak: `replaceDart` i
`src/ui/gameActions.ts` spelar bara om `addDart`, `enterStegeMode` och `exitStegeMode` efter den rättade pilen,
så en `editRound`-händelse som ligger efter pilen kastas.

**Andra vägen till samma fel ("‹ Ändra pilar"):**
1. Starta en match med Anna och Bert. Anna kastar S1, M, M och Bert S2, M, M (båda förs in automatiskt).
2. Anna kastar S3, S4, M. Fältvalsarket visas.
3. Öppna Protokoll och rätta Berts runda på 2 till S2, T2, M (8 p). Berts total blir 8.
4. Stäng protokollet och tryck "‹ Ändra pilar".

Förväntat: Berts total är kvar på 8. Faktiskt: den går tillbaka till 2. `removeLastDart` i `src/game/match.ts`
tar bort sista pilen och alla händelser efter den, även `editRound`.

**Skärmdumpar:** `bug-editround-lost.png`, `bug-editround-lost-andra-pilar.png`
**Test:** `robusthet › rättad tidigare runda överlever att man rättar en pil i pågående tur` och
`robusthet › rättning av annan spelares runda överlever "‹ Ändra pilar"` (båda test.fail)

### B3 – Medel: enspelarmatch räknas inte som vinst (A15)

**Steg**
1. Spela klart en match med en spelare.
2. Öppna Statistik → Spelare.

**Förväntat:** Vinster 1 (100 %), enligt regler.md 5 och A15: "I en match med 1 spelare räknas spelaren som
vinnare i statistiken".

**Faktiskt:** "Vinster 0 (–)". `summarize()` i `src/storage/stats.ts` räknar vinster bara i matcher med minst 2
spelare (`isVersus`). Om detta är ett medvetet beslut ska regler.md A15 ändras. I dag strider koden mot facit.

**Skärmdump:** `bug-a15-wins.png`
**Test:** `robusthet › A15: enspelarmatch ger 1 vinst i statistiken` (test.fail)

### B4 – Medel: spelarchipsen i Statistik klipps

**Steg**
1. Ha 5 eller fler spelare med matcher, varav någon med långt namn, till exempel 12 tecken.
2. Öppna Statistik (fliken Spelare eller Utveckl.).

**Förväntat:** Chipsen behåller hela namnet och raden scrollar i sidled (design 2.6: "chips, scroll i sidled").

**Faktiskt:** Chipsen krymper (`flex-shrink` är kvar på 1 i `.chips.scroll-x`), så namnen klipps till "Davi",
"Åsa-M", "An", och i Utveckling till "D" och "E". Spelare går inte att identifiera.

**Skärmdumpar:** `412-pub-04-stat-spelare.png`, `360-ljust-07-stat-utveckling.png`, `bug-stat-chips.png`
**Test:** `layout › Statistik: spelarchipsen visar hela namnet` (test.fail)

### B5 – Medel: engelska skärmläsartexter (dnd-kit) på Matchstart

**Steg**
1. Gå till Ny match och välj 2 spelare.
2. Fokusera ≡-handtaget med TalkBack eller tangentbord, tryck mellanslag, pil upp och mellanslag.

**Förväntat:** Svenska texter (krav: "Svenska"), utan interna id:n.

**Faktiskt:** Den dolda instruktionen är "To pick up a draggable item, press the space bar. …", och
live-regionen läser upp "Draggable item 81efff2b-… was moved over droppable area db4d73ce-…".
`aria-roledescription` är "sortable". Själva omordningen fungerar.

**Skärmdump:** `bug-dnd-engelska.png`. Den dolda texten är gjord synlig med gul bakgrund för skärmdumpen.
**Test:** `layout › Matchstart: skärmläsartexter för dragningen är på svenska` (test.fail)

### B6 – Låg: rättning på Stanna/Fortsätt-arket tappar valet av Stege

**Steg**
1. Starta en match och kasta T20, S1, D18 med vanlig inmatning.
2. Välj "Stege" i fältvalet. Stanna/Fortsätt-arket visas.
3. Tryck på pilplats 1 och välj 20 → S på tavlan.

**Förväntat:** Stanna/Fortsätt-arket visas igen med den rättade pilen (K16).

**Faktiskt:** Fältvalet (18 / Stege / 20 / 1) visas igen, så spelaren måste välja Stege en gång till. Orsak: samma
som B2, `replaceDart` spelar inte om `chooseField`. När stegen är låst före kastet fungerar rättningen.

**Skärmdump:** `bug-stege-ratta-pil.png`
**Test:** `… › rätta pil på Stanna/Fortsätt efter att Stege valts i fältvalet` (test.fail)

### B7 – Låg: toasten ligger över resultattavlan

**Steg:** Avsluta en runda med 4–8 spelare (till exempel Stanna i en stege) och öppna sedan Protokoll inom 2,5 s.
**Förväntat:** Toasten ligger ovanför nedre raden (design 3.7) och täcker inga poäng.
**Faktiskt:** Toasten ligger mitt på skärmen ovanpå resultattavlans nedre rader (Gunilla och Hampus syns inte) och
ovanpå raden "Tur: …". Den ligger också över protokollarket.
**Skärmdumpar:** `412-pub-21-efter-stanna-8p.png`, `412-pub-21-efter-stanna-4p.png` (täcker Åsa-Märta och David),
`360-ljust-21-efter-stanna-8p.png`, `412-pub-22-protokoll-8p.png`

### B8 – Låg: darttavlan krymper kraftigt under Stanna/Fortsätt

**Steg:** Lås Stege och kasta 20, 1, 18.
**Förväntat:** Tavlans övre del syns fortfarande läsbart (design 3.9).
**Faktiskt:** Tavlan skalas ned till ca 140 px vid 412 och ca 110 px vid 360. Etiketterna och S/D/T-brickorna går
inte att läsa. Vid 360 bryts dessutom "FORTSÄTT (+3 pilar, nästa värde 66 p)" så att bara "p)" hamnar på andra
raden.
**Skärmdumpar:** `412-pub-18-stege-efter-1-8p.png`, `360-ljust-20-stege-efter-3-4p.png`, `360-pub-18-stege-efter-1-4p.png`

### B9 – Låg: träffytor under 48 px

- "+6 spelare" i komprimerat stegeläge (360×800, 8 spelare) är 77×24 px. Skärmdump: `360-pub-17-stege-kastar-8p.png`.
- Protokollets rättningsceller är 48×32 px (design 5.1: inget tryckbart under 48×48). Skärmdump: `412-pub-22-protokoll-8p.png`.

Alla övriga knappar på alla skärmar mättes till minst 48×48 px. Tavlans sektorer mättes inte med bbox, eftersom de är kilformade.

### B10 – Låg: Utvecklingsdiagrammet

Linjeetiketterna klipps i högerkanten ("Wwwwwww", "Åsa-Märta"), och "David" krockar med en markör ("Da id").
**Skärmdump:** `412-pub-07-stat-utveckling.png`

### B11 – Låg: Matchslut vid 360 px

Kolumnrubrikerna går ihop till "POÄNGSNITT". Ett namn på 12 tecken bryts under färgpricken, och kronan hamnar under "1.".
**Skärmdumpar:** `360-pub-24-matchslut-8p.png`, `360-ljust-24-matchslut-2p.png`

### B12 – Låg: temaväljaren bryter "○ Ljust" på två rader

Alternativet Ljust bryts alltid på två rader ("○"/"●" ovanför "Ljust"), medan Pub står på en rad. Det gäller
båda temana och båda bredderna.
**Skärmdumpar:** `412-pub-02-installningar.png`, `412-ljust-02-installningar.png`

### B13 – Låg: otydlig Ångra-etikett vid turbyte

När föregående spelares runda fördes in automatiskt visar Ångra vid nästa spelares tur bara "Miss" (pilen som
ångras). Design 3.6 vill att etiketten säger vad som ångras, till exempel "Ångra Hampus val". Funktionen är rätt:
Hampus tredje pil tas bort och hans tur öppnas igen.
**Skärmdump:** `412-pub-12-spel-8p.png`

### B14 – Låg: outnyttjad höjd med 1–4 spelare

Med 1–4 spelare blir det 100–250 px tomt mellan resultattavlan och rundinfon. Design 3.1 säger att överbliven
höjd ska gå till sifferknapparna (upp till 76 px).
**Skärmdumpar:** `412-pub-12-spel-1p.png`, `412-ljust-12-spel-4p.png`

---

## Verifierat OK (kört, inte antaget)

**Regler genom UI:t** (`e2e/qa.spec.ts`, describe "regler genom UI" och "… omgång 7 och kantfall"), med poängen
på skärmen jämförd med facit:
- T01/T59: 80 p, alternativen 20 (80 p) och 5 (5 p), MPR 4,00, 67 %.
- T08/T61 Shanghai: 170 p med automatiskt val, toast med "Shanghai", MPR 6,00, 100 %. T09 (T1 S1 D1) 56 p.
  T04/T06: ingen Shanghai, 42 respektive 25 p.
- T11 Shanghai på upptagen 20: strykningsarket visas, 20 finns inte bland alternativen men Stege gör det, och 7
  stryks utan bonus. Statistiken visar 0,50 och 17 %.
- T12/T14: tvingat val. Lagliga = {5} ger automatiskt val, utan ark.
- T17: tre missar, "Förslag" på 1, Stege stryks och knappen visar "Stege ✗".
- T18/T19: 20/1/18/Stege som alternativ. När 20, 1 och 18 är upptagna startar Stege automatiskt, eftersom
  strykning är blockerad.
- T28 wrap 5-20-1: 30 p. T29 12-5-20 via vanlig inmatning ger Stege (30 p) bland valen och MPR 6,00 (D12/T5/S20). K6:
  startstege med upptagen Stege ger bara siffrorna. T38: förlängning åt båda hållen i ordningen 13, 5, 4 ger 66 p. T39 över wrap: 66 p.
- T45 lucka: 0 p, MPR 1,50, 50 %. T48/T66 fel i omgång 3: 0 p, MPR 2,00, 67 %.
- T65b: D/T på stegpilar ger 30 p och MPR 6,00. Stege upptäckt i efterhand med T20/S1/D18 och en förlängning ger
  66 p och MPR 4,50.
- T51/T53: 30 → 66 → 108 → 156 → 210 → 270 i Stanna-knappen, och full stege med Bull i omgång 7 ger 336 p,
  3,00 och 100 %. T55, T57 och T58 i omgång 7 ger 0.
- T69: 188 p, snitt 94,0, MPR 3,25 och 92 %. MPR räknas alltså per 3 pilar och inte per runda.
- T24/K8: sista fältet Stege utan startstege stryks automatiskt, och matchen slutar på 210 p.
- T30: låst stege med 20, 1, 4 ger vanligt fältval utan Stege. T33/K9: bull i omgång 1 registreras inte och visar
  hjälptexten.
- K16: en felaktig pil mitt i en förlängning rättas via pilplatsen och statusen går från "stegen bryts" till
  "Möjlig: ja".
- Avbryt mellan omgångar går tillbaka till Stanna/Fortsätt.

**Robusthet**
- Omladdning mitt i stegeomgång 2 (efter St T4) kommer tillbaka till exakt samma pil och omgång.
- Ångra över tre turbyten med auto-val, val och strykning: rätt aktiv spelare, rätt total och rätt etikett i
  varje steg.
- Rättning av en tidigare runda via Protokoll räknar om total, snitt, MPR och träff%. Se B2 för undantaget.
- En avslutad match räknas exakt en gång efter "Till start", efter omladdning på Matchslut, efter bakåt efter 10 s
  och efter "Ångra sista rundan" → spela klart igen → Revansch.
- En avbruten match räknas inte, varken via Meny → Avsluta match eller via "Starta ny".
- Export ger `shanghai21-ÅÅÅÅMMDD.json`. Radera allt + import tur och retur ger identiska nyckeltal. En ogiltig
  fil ger ett felmeddelande och lämnar data orörd.
- Offline: efter att service workern tagit kontroll startar appen under `/shanghai21/` med nätet avstängt, även
  på `#/statistik`.

**Dra och släpp**
- Pekare: att dra ≡ från sista till första plats ändrar ordningen, och matchen startar med den spelaren aktiv.
- Touch via CDP: ett långt tryck (350 ms) och en dragning ändrar ordningen. `touch-action` på handtaget är `none`.
- ▲▼ fungerar. ▲ är inaktiv på första raden.
- Notering: dnd-kit sväljer klick under de första ca 50 ms efter en dragning. Det spelar ingen roll för en
  människa, men tester behöver vänta.

**Visuellt** (alla 40 skärmar × 4 varianter: 412×915 och 360×800, Pub och Ljust, 1, 4 och 8 spelare; varje bild
granskad): inga engelska texter i det synliga UI:t (bortsett från B5) och ingen sidledsscroll (uppmätt).
Resultattavlan med 8 spelare ryms utan scroll vid 412×915 i både normalt läge och stegeläge (uppmätt). Kontrasten
är **bedömd visuellt, inte uppmätt**. Ingen text såg svag ut i något av temana.

## Inte testat

- Fysisk Galaxy S25: verklig touch, TalkBack, Wake Lock, vibration och ljud. All testning skedde i Chromium-emulering.
- Surfplattebredd: krav.md anger endast mobil.
- Teckenförstoring 130 %.

## Nya e2e-tester

`e2e/qa.spec.ts`: 49 tester körs i den vanliga sviten. Av dem är 8 markerade `test.fail` för B1 (två storlekar),
B2 (två vägar), B3, B4, B5 och B6. Testerna ska vändas till vanliga tester när buggarna är rättade. De 4 skärmdumpstesterna
körs bara med `QA_SCREENS=1`. Hela sviten (`npm run test:e2e`) är grön: 54 passerade, varav 8 förväntade
misslyckanden, och 4 överhoppade. `npm test` (260) och `npm run build` passerar också.
