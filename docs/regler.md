# Regler – Shanghai 21 (formell specifikation)

Källa: `docs/krav.md` (beslut från användaren). Det här dokumentet är normativt för spellogiken och för testerna. Allt som inte står i krav.md finns i avsnitt 7 och är märkt **ANTAGET**.

---

## 1. Definitioner

### 1.1 Fält
- Ett protokoll per spelare har **21 fält**: siffrefälten `1`, `2`, …, `20` och fältet `Stege`.
- Ett fält är **ledigt** tills det har fått ett resultat (poäng eller 0). Därefter är det **upptaget** och kan inte väljas igen.
- Inget Yatzy-protokoll. Ingen bonus för övre del. Den enda bonusen är Shanghai-bonusen (avsnitt 2.2).

### 1.2 Runda och tur
- En **runda** är en spelares tur. Den avslutas när rundans resultat har förts in på exakt ett fält.
- En vanlig runda består av 3 pilar.
- En stegerunda består av 1–7 **omgångar** med exakt 3 pilar var, alltså 3–21 pilar (avsnitt 3). Hela stegen spelas inom samma tur (ANTAGET A9).
- Varje spelare spelar exakt 21 rundor per match, en per fält.

### 1.3 Pil
En pil är något av följande:
- `(s, m)`, där sektionen `s ∈ {1..20}` och multiplikatorn `m ∈ {S, D, T}` med värdet S=1, D=2, T=3.
- `M` (Miss). Bull och bullseye i en vanlig runda matas in som `M` och räknas som Miss.
- `B` (Bull). Finns bara i stegeläge och har effekt bara i stegens 7:e omgång (avsnitt 3.5). I stegen ger enkel bull 25 poäng och bullseye 50 (BESLUTAT 2026-11-29), och 1 resp. 2 markeringar i MPR (BESLUTAT, A4/A8). `BE` betecknar bullseye. I omgång 1–6 behandlas `B` som en ogiltig pil, på samma sätt som `M`.

Notation i dokumentet: `S20`, `D5`, `T19`, `M`, `B`, `BE`. En sektion utan multiplikator, t.ex. `20`, betyder singel (`S20`). Multiplikatorn påverkar inte om stegen är giltig, men den påverkar stegens poäng (3.7).

### 1.4 Tavlans ordning
Cirkulär lista med index 0–19:

```
idx:  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19
sek: 20  1 18  4 13  6 10 15  2 17  3 19  7 16  8 11 14  9 12  5
```
Två sektioner är **grannar** om deras index skiljer sig med 1 modulo 20. Därmed är 5 och 20 grannar.

En **båge** av längd n (1 ≤ n ≤ 20) är en mängd `{ord[(i+j) mod 20] : j = 0..n−1}` för något startindex i. En mängd sektioner är **sammanhängande** om den är en båge.

---

## 2. Siffrefält

### 2.1 Poäng
För siffrefältet `n`:

```
poäng(n) = Σ m(p) för alla pilar p i rundan med s(p) = n,  multiplicerat med n
         + 50 om rundan är en Shanghai på n
```
Pilar som träffar andra sektioner, samt `M`, ger 0 på fältet n.

Exempel: `S20, T20, S5` valt på 20 ger 20 + 60 = 80. Femman räknas inte.

### 2.2 Shanghai
- En runda är en **Shanghai på n** om dess 3 pilar är exakt en `Sn`, en `Dn` och en `Tn`, i valfri ordning.
- Bonusen är +50. Det blir ingen direktvinst.
- Bonusen ges bara om fältet n väljs för rundan (ANTAGET A1). Poängen blir då 6n + 50.
- Är n redan upptagen kan bonusen inte tas ut. Rundan hanteras som vilken runda som helst, och någon annan träffad ledig siffra eller strykning gäller.
- En stegeomgång kan aldrig ge Shanghai, eftersom stegen kräver tre olika sektioner.

### 2.3 Lagliga val efter rundans första 3 pilar
Låt `P = (p1, p2, p3)` vara rundans tre första pilar.

```
H = { s(p) : p ∈ P, p ≠ M, p ≠ B, fältet s(p) är ledigt }
L = { Stege }  om Stege är ledigt och P bildar en startstege (3.2), annars ∅
Lagliga = H ∪ L
```
- Om `Lagliga ≠ ∅` måste spelaren välja ett fält i `Lagliga`. Det är inte tillåtet att stryka.
- Om `Lagliga = ∅` måste spelaren **stryka**: välja valfritt ledigt fält, Stege inräknat (ANTAGET A3), och det fältet får 0. En ledig stege som pilarna bildar gör alltså `Lagliga` icke-tom och blockerar strykning (ANTAGET A2).
- Spelaren väljer fritt mellan stegen och träffade siffror. Det finns ingen prioritetsordning.
- **Automatiskt val:** om exakt ett alternativ finns förs det in automatiskt och turen går vidare. Det gäller också en tvingad strykning när bara ett fält är ledigt. Om Stege är det enda alternativet startar stegeläget automatiskt.
- Appen föreslår den lägsta lediga siffran som mål. Förslaget är bara en hjälp och påverkar inte reglerna.

---

## 3. Stege

### 3.1 Översikt
Stegen byggs upp i omgångar om 3 pilar. Efter varje lyckad omgång 1–6 väljer spelaren **stanna** eller **fortsätta**. En misslyckad omgång ger stegen 0 poäng, och fältet förbrukas. S/D/T påverkar inte om stegen är giltig, men väl dess poäng.

Låt `A_k` vara stegens mängd sektioner efter k lyckade omgångar. Låt `N_k` vara mängden sektioner (och eventuellt `B`) i omgång k.

### 3.2 Omgång 1 (startstege)
Omgång 1 är giltig om och endast om:
1. ingen av pilarna är `M` eller `B`,
2. de tre sektionerna är parvis olika, och
3. mängden `{s(p1), s(p2), s(p3)}` är en båge av längd 3.

Ordningen pilarna kastas i spelar ingen roll. Då gäller `A_1 = N_1`.

### 3.3 Omgång k, 2 ≤ k ≤ 6 (förlängning)
Omgången är giltig om och endast om:
1. ingen av de tre pilarna är `M` eller `B`,
2. de tre sektionerna är parvis olika,
3. ingen av dem finns i `A_{k−1}`, och
4. `A_{k−1} ∪ N_k` är en båge av längd 3k.

Kastordningen spelar ingen roll. Förlängning kan ske åt ena hållet, åt andra hållet eller åt båda hållen i samma omgång, så länge villkor 4 håller. Exempel: `A_1 = {20,1,18}` plus `(5, 4, 13)` ger bågen 5-20-1-18-4-13, som är giltig. Vid giltig omgång gäller `A_k = A_{k−1} ∪ N_k`.

### 3.4 Antal sektioner
|A_k| = 3k för k = 1..6. Efter omgång 6 ingår 18 sektioner, och de 2 sektioner som saknas är grannar till varandra.

### 3.5 Omgång 7 (fullbordan)
Låt `R = {alla 20 sektioner} \ A_6`, där |R| = 2. Omgång 7 är giltig om och endast om de tre pilarna i valfri ordning är exakt `R`:s två sektioner plus en `B`. Allt annat är ogiltigt: `M`, en sektion som redan ingår, två bull eller en saknad bull. Efter omgång 7 tar stegen slut, och det finns inget val att fortsätta.

### 3.6 Misslyckande
Om en omgång k ≥ 2 är ogiltig får fältet Stege 0 poäng. Det gäller oavsett tidigare lyckade omgångar, och rundan tar slut. Är omgång 1 ogiltig finns ingen stege att välja, och avsnitt 2.3 gäller.

### 3.7 Poäng
**Ändrat 2026-11-29 (BESLUTAT):** Stegens poäng är summan av pilarnas värde, med S/D/T inräknat. Det tidigare systemet med 10 poäng per träff som ökade per omgång (30/66/108 … 336) utgår.

```
värde(Sn) = n,  värde(Dn) = 2n,  värde(Tn) = 3n
värde(B)  = 25 (enkel bull, bara omgång 7)
värde(BE) = 50 (bullseye, bara omgång 7)
poäng     = Σ värde(p) för alla pilar p i de k lyckade omgångarna
```

- Stannar spelaren efter k lyckade omgångar, eller fullbordar k = 7, blir poängen summan av de 3k pilarnas värde.
- Misslyckas en förlängning blir stegen 0 (3.6), och allt som samlats ihop går förlorat.
- Värdet att stanna på efter en omgång är alltså känt ("Stanna (X p)"). Nästa omgångs värde är inte förutbestämt.

Exempel: `20,1,18` ger 39. `T20,D1,S18` ger 60 + 2 + 18 = 80. `20,1,18 | 4,13,6` ger 39 + 23 = 62. En full stege med enbart singlar och enkel bull ger 1 + 2 + … + 20 + 25 = 235. Med bullseye blir det 260.

### 3.8 Stegeläge och inmatning (regelmässiga konsekvenser)
- Pilar som matas in i stegeläget har en multiplikator (S/D/T). Den används i MPR och i stegens poäng (3.7).
- På tavlan i stegeläge finns bull som en egen yta, skild från Miss (ANTAGET A8).

---

## 4. Statistik: MPR och träffprocent

### 4.1 Markeringar och träffar per pil
- **Vanlig runda:** en pil är en **träff** om dess sektion är lika med det valda siffrefältet. Den ger då `m` markeringar (S=1, D=2, T=3). Övriga pilar, inklusive `M` och bull, är missar med 0 markeringar (ANTAGET A6). En struken runda ger 0 träffar och 0 markeringar.
- **Stegerunda:** varje pil i en lyckad omgång är en träff och ger markeringar efter sin multiplikator, S=1, D=2, T=3 (BESLUTAT 2026-11-29). Multiplikatorn ingår också i stegens poäng (3.7). Pilarna i en misslyckad omgång är missar med 0 markeringar, men de räknas som kastade pilar (ANTAGET A4, A7). Träffarna från tidigare lyckade omgångar behålls i statistiken även om stegen får 0 poäng (ANTAGET A7).
- En struken stege (avsnitt 2.3) är en vanlig runda med 3 pilar och 0 träffar.

### 4.2 Formler
För en valfri mängd pilar X (en runda, en stege, en match eller alla matcher):

```
MPR(X)         = markeringar(X) × 3 / pilar(X)      (markeringar per 3 pilar, ANTAGET A5)
Träffprocent(X) = träffar(X) / pilar(X) × 100 %
```
- För en vanlig runda gäller pilar = 3, så MPR = rundans markeringar (0–9).
- För en stege är MPR 3,0 om ingen omgång misslyckades.
- På matchnivå summeras markeringar, träffar och pilar över alla spelade rundor innan divisionen. Man tar alltså inte medelvärdet av rundornas värden.
- Träffprocent per siffra n = träffar ÷ pilar, räknat över de rundor där n var det valda fältet (ANTAGET A12).
- Visade värden avrundas till 2 decimaler för MPR och till 1 decimal för procent. Beräkningen sker utan avrundning (ANTAGET A13).

### 4.3 Snitt
`Snitt = totalpoäng / antal avslutade rundor` (ANTAGET A11). En stegerunda räknas som 1 runda. Om inga rundor har spelats visas inget snitt (ANTAGET A13).

### 4.4 Antal Shanghai
Räknar bara rundor där Shanghai-bonusen faktiskt delades ut (ANTAGET A14).

---

## 5. Matchförlopp, matchslut och vinnare
- 1–8 spelare turas om i den startordning som valts. Varje tur är exakt en runda.
- Matchen tar slut när alla spelare har spelat 21 rundor, så att alla fält är upptagna.
- `Totalpoäng = Σ fältens poäng`, där Shanghai-bonusen ingår i siffrefältens poäng.
- Spelaren med högst totalpoäng vinner. Har flera spelare samma högsta totalpoäng delar de på vinsten, och alla räknas som vinnare.
- Har matchen bara en spelare utses den spelaren till vinnare av matchen (BESLUTAT A15). Det räknas inte som vinst i statistiken.

---

## 6. Kantfall

| # | Situation | Hantering |
|---|---|---|
| K1 | Alla 3 pilar `M` (eller bull) | `Lagliga = ∅`, så spelaren stryker valfritt ledigt fält. |
| K2 | Pilarna träffar bara upptagna siffror | Spelaren stryker, utom när pilarna bildar en startstege och Stege är ledig. Då är Stege det enda valet. |
| K3 | Shanghai på en upptagen siffra | Ingen bonus. Andra lediga träffade siffror eller Stege får väljas, annars stryker spelaren. |
| K4 | Samma siffra träffas av 3 singlar eller 3 dubblar | Ingen Shanghai. Summan räknas vanligt. |
| K5 | Startstege bildas men en träffad siffra ger mer | Spelaren väljer fritt. |
| K6 | Startstege bildas men Stege är upptagen | Stege är inget alternativ. Bara träffade lediga siffror gäller, annars stryker spelaren. |
| K7 | Bara ett ledigt fält återstår | Det enda alternativet förs in automatiskt, och det kan vara en strykning (0). |
| K8 | Det sista lediga fältet är Stege, och pilarna bildar ingen startstege | Stege stryks automatiskt och får 0. |
| K9 | Bull i omgång 1–6 | Pilen räknas som en ogiltig pil. Omgång 1 blir ingen stege, och omgång 2–6 misslyckas. |
| K10 | Bull i omgång 7 | Tillåten och krävs, i valfri position. |
| K11 | En sektion upprepas i en omgång, eller finns redan i stegen | Omgången är ogiltig, och stegen får 0 (omgång 1: ingen stege). |
| K12 | De nya sektionerna ligger på båda sidor om stegen | Giltigt om unionen är en båge. |
| K13 | De nya sektionerna är sammanhängande men lämnar en lucka mot stegen | Ogiltigt, eftersom unionen inte är en båge. |
| K14 | Spelaren stannar efter omgång 6 | Summan av de 18 pilarnas värde, t.ex. 189 med enbart singlar enligt T51. |
| K15 | En omgång misslyckas efter flera lyckade | Stegen får 0, och tidigare poäng går förlorade. |
| K16 | Rättning eller ångra mitt i en stege | Spelet återgår till föregående tillstånd. Reglerna utvärderas om från början på den rättade pilsekvensen. |

---

## 7. Antaganden (ej bekräftade av användaren)

- **A1 – ANTAGET:** Shanghai-bonusen ges bara när Shanghai-siffran är det fält som väljs. Bonusen ingår i fältets poäng.
- **A2 – ANTAGET:** En ledig stege som de 3 pilarna bildar blockerar strykning, eftersom Stege då är ett lagligt val.
- **A3 – ANTAGET:** Stege-fältet kan självt vara det fält som stryks.
- **A4 – BESLUTAT:** Stegepilar ger markeringar efter multiplikator i MPR (S=1, D=2, T=3). Bull i stegens 7:e omgång ger 1 markering (yttre bull) eller 2 (bullseye). Inmatning i stegeläget: tryck på en sektion på tavlan, sedan S/D/T (för bull: Bull/Bullseye). Träffprocent för stege = träffar ÷ kastade pilar, där pilarna i en misslyckad omgång räknas med.
- **A5 – BESLUTAT:** MPR räknas som markeringar per 3 pilar (`markeringar × 3 / pilar`) på alla nivåer. En stege med 21 pilar väger alltså som 7 vanliga rundor.
- **A6 – ANTAGET:** Bull- och miss-pilar i en vanlig runda räknas som missar i träffprocenten.
- **A7 – ANTAGET:** I en misslyckad stegeomgång räknas ingen av omgångens 3 pilar som träff, men alla räknas som kastade. Träffarna och markeringarna från tidigare lyckade omgångar finns kvar i statistiken även om stegen får 0 poäng.
- **A8 – BESLUTAT:** I stegeläge finns bull som en egen inmatning, skild från Miss. Enkel bull ger 25 och bullseye 50 stegpoäng (BESLUTAT 2026-11-29), och 1 resp. 2 markeringar i MPR.
- **A9 – ANTAGET:** Hela stegen (alla omgångar) spelas i en och samma tur. Turen går vidare först när spelaren stannar, stegen misslyckas eller omgång 7 är kastad.
- **A10 – UTGÅR:** Stegepilar matas nu in med multiplikator.
- **A11 – ANTAGET:** "Snitt" i resultattavlan = poäng per avslutad runda. En stegerunda räknas som 1 runda.
- **A12 – ANTAGET:** Träffprocent per siffra n räknas på de rundor där n var det valda fältet, även strukna rundor på n.
- **A13 – ANTAGET:** Visade värden avrundas till 2 decimaler (MPR) och 1 decimal (procent). Om 0 pilar har kastats visas "–" i stället för en division med noll.
- **A14 – ANTAGET:** Statistiken "antal Shanghai" räknar bara tilldelade bonusar, inte S+D+T på en upptagen siffra.
- **A15 – BESLUTAT 2026-11-29:** I en match med 1 spelare kan spelaren visas som vinnare av matchen, till exempel på Matchslut. Matchen räknas däremot **inte** som vinst i statistiken ("man har ju inte vunnit mot någon"). Den räknas i antal matcher, snittpoäng, MPR och träffprocent.

---

## 8. Testfall

Format:
- `lediga` = lediga fält före rundan. "alla" betyder alla 21 fält. `alla utom X` listar de upptagna fälten.
- `kast` = pilar i kastordning. Stegeomgångar skiljs åt med `|`.
- `val` = spelarens val av fält, följt av stegebeslut (`fortsätt` / `stanna`).
- `förväntat` = poäng på det valda fältet och, i förekommande fall, lagliga val eller statistik.

### 8.1 Vanliga rundor och Shanghai

| id | kategori | lediga | kast | val | förväntat |
|---|---|---|---|---|---|
| T01 | vanlig | alla | S20, T20, S5 | 20 | 80 |
| T02 | vanlig | alla | S20, T20, S5 | 5 | 5 |
| T03 | vanlig | alla | T19, M, T19 | 19 | 114 |
| T04 | vanlig | alla | D7, D7, D7 | 7 | 42 (ingen Shanghai) |
| T05 | vanlig | alla | S3, S3, S3 | 3 | 9 (ingen Shanghai) |
| T06 | vanlig | alla | S5, D5, D5 | 5 | 25 (ingen Shanghai) |
| T07 | vanlig | alla | S1, M, M | 1 | 1. Lagliga = {1}, så valet görs automatiskt |
| T08 | shanghai | alla | S20, D20, T20 | 20 | 170 (120 + 50) |
| T09 | shanghai | alla | T1, S1, D1 | 1 | 56 (6 + 50). Ordningen spelar ingen roll |
| T10 | shanghai | alla | D12, T12, S12 | 12 | 122 (72 + 50) |
| T11 | shanghai upptagen | alla utom 20 | S20, D20, T20 | stryk 7 | Lagliga = ∅, så spelaren stryker valfritt ledigt fält. 7 → 0, ingen bonus |
| T12 | shanghai, annat fält | alla utom 20 | S20, D20, S5 | 5 | 5. Lagliga = {5} |

### 8.2 Lagliga val och strykning

| id | kategori | lediga | kast | val | förväntat |
|---|---|---|---|---|---|
| T13 | lagliga | alla | S20, T20, S5 | – | Lagliga = {20, 5} |
| T14 | lagliga | alla utom 20 | S20, S5, M | – | Lagliga = {5}, automatiskt val. 5 → 5 |
| T15 | stryk | alla | M, M, M | – | Lagliga = ∅. Stryk tillåtet på alla 21 fält |
| T16 | stryk | alla utom 20, 5 | S20, T20, S5 | – | Lagliga = ∅. Stryk på valfritt ledigt fält |
| T17 | stryk | alla | M, M, M | stryk Stege | Stege → 0, Stege upptagen (A3) |
| T18 | lagliga + stege | alla | S20, S1, S18 | – | Lagliga = {20, 1, 18, Stege} |
| T19 | stege blockerar stryk | alla utom 20, 1, 18 | S20, S1, S18 | – | Lagliga = {Stege}, automatiskt val (A2) |
| T20 | stege upptagen | alla utom 20, 1, 18, Stege | S20, S1, S18 | – | Lagliga = ∅, så spelaren stryker |
| T21 | ingen stege | alla | S20, S1, M | – | Lagliga = {20, 1} |
| T22 | sista fält | endast 7 | S8, S9, M | – | Automatisk strykning: 7 → 0 |
| T23 | sista fält | endast 7 | D7, S9, M | – | Automatiskt: 7 → 14 |
| T24 | sista fält stege | endast Stege | S20, S1, S4 | – | Ingen startstege. Automatisk strykning: Stege → 0 |
| T25 | val stege mot siffra | alla | T20, S1, D18 | 20 | 60 (spelaren får välja siffran trots stegen) |

### 8.3 Stege – start (omgång 1)

| id | kategori | lediga | kast | val | förväntat |
|---|---|---|---|---|---|
| T26 | stege start | alla | 20, 1, 18 | Stege, stanna | 39 |
| T27 | stege start, ordning | alla | T1, S18, D20 | Stege, stanna | 61 (3 + 18 + 40, ordningen spelar ingen roll) |
| T28 | stege wrap | alla | 5, 20, 1 | Stege, stanna | 26 |
| T29 | stege wrap | alla | 12, 5, 20 | Stege, stanna | 37 |
| T30 | ogiltig start | alla | 20, 1, 4 | – | Ingen stege (18 saknas). Lagliga = {20, 1, 4} |
| T31 | ogiltig start, dubblett | alla | 20, 20, 1 | – | Ingen stege. Lagliga = {20, 1} |
| T32 | ogiltig start, miss | alla | 20, 1, M | – | Ingen stege |
| T33 | ogiltig start, bull | alla | 20, 1, B | – | Ingen stege (bull i omgång 1 är ogiltig) |
| T34 | ogiltig start, ej grannar | alla | 20, 18, 4 | – | Ingen stege (1 saknas mellan 20 och 18) |

### 8.4 Stege – förlängning

| id | kategori | lediga | kast | val | förväntat |
|---|---|---|---|---|---|
| T35 | förlängning medurs | alla | 20,1,18 \| 4,13,6 | fortsätt, stanna | 62 |
| T36 | förlängning, valfri ordning | alla | 20,1,18 \| 6,4,13 | fortsätt, stanna | 62 |
| T37 | förlängning moturs | alla | 20,1,18 \| 5,12,9 | fortsätt, stanna | 65 |
| T38 | förlängning båda håll | alla | 20,1,18 \| 5,4,13 | fortsätt, stanna | 61 (bågen 5-20-1-18-4-13) |
| T39 | förlängning över wrap | alla | 9,12,5 \| 1,20,18 | fortsätt, stanna | 65 |
| T40 | S/D/T räknas i poängen | alla | T20,D1,S18 \| T4,D13,S6 | fortsätt, stanna | 124 (80 + 44) |
| T41 | dubblett i omgången | alla | 20,1,18 \| 4,13,13 | fortsätt | 0 (Stege förbrukad) |
| T42 | dubblett mot stegen | alla | 20,1,18 \| 4,13,1 | fortsätt | 0 |
| T43 | miss i förlängning | alla | 20,1,18 \| 4,13,M | fortsätt | 0 |
| T44 | lucka | alla | 20,1,18 \| 4,6,10 | fortsätt | 0 (13 saknas, så unionen är ingen båge) |
| T45 | lucka, nya sammanhängande | alla | 20,1,18 \| 13,6,10 | fortsätt | 0 (4 saknas) |
| T46 | bull i omgång 2 | alla | 20,1,18 \| 4,13,B | fortsätt | 0 |
| T47 | 3 omgångar | alla | 20,1,18 \| 4,13,6 \| 10,15,2 | fortsätt, fortsätt, stanna | 89 |
| T48 | fel i omgång 3 | alla | 20,1,18 \| 4,13,6 \| 10,15,M | fortsätt, fortsätt | 0 (de 62 poängen går förlorade) |
| T49 | 4 omgångar | alla | 20,1,18 \| 4,13,6 \| 10,15,2 \| 17,3,19 | fortsätt ×3, stanna | 128 |
| T50 | 5 omgångar | alla | 20,1,18 \| 4,13,6 \| 10,15,2 \| 17,3,19 \| 7,16,8 | fortsätt ×4, stanna | 159 |
| T51 | stanna efter omgång 6 | alla | 20,1,18 \| 4,13,6 \| 10,15,2 \| 17,3,19 \| 7,16,8 \| 11,14,5 | fortsätt ×5, stanna | 189. Saknas: {9, 12} |
| T52 | omgång 6, de saknade inte grannar | alla | 20,1,18 \| 4,13,6 \| 10,15,2 \| 17,3,19 \| 7,16,8 \| 11,9,5 | fortsätt ×5 | 0 (14 saknas, så unionen är ingen båge) |

### 8.5 Stege – omgång 7

Bas för T53–T58: omgång 1–6 enligt T51 (`A_6` = alla utom 9 och 12), därefter "fortsätt".

| id | kategori | kast omgång 7 | förväntat |
|---|---|---|---|
| T53 | fullbordan | 9, 12, B | 235 (189 + 9 + 12 + 25) |
| T54 | fullbordan, bull först | B, 12, 9 | 235 |
| T55 | miss i stället för bull | 9, 12, M | 0 |
| T56 | sektion i stället för bull | 9, 12, 20 | 0 |
| T57 | en saknad sektion fattas | 9, B, 14 | 0 |
| T58 | två bull | 9, B, B | 0 |

### 8.6 MPR och träffprocent

| id | kategori | runda/kast | val | förväntat |
|---|---|---|---|---|
| T59 | runda | S20, T20, S5 | 20 | markeringar 4, MPR 4,00, träffar 2/3 = 66,7 % |
| T60 | runda | S20, T20, S5 | 5 | markeringar 1, MPR 1,00, träffar 1/3 = 33,3 % |
| T61 | runda shanghai | S20, D20, T20 | 20 | markeringar 6, MPR 6,00, 3/3 = 100,0 % |
| T62 | runda T×3 | T20, T20, T20 | 20 | markeringar 9, MPR 9,00, 100,0 % |
| T63 | runda struken | M, M, M | stryk 7 | markeringar 0, MPR 0,00, 0/3 = 0,0 % |
| T64 | runda bull | S20, M(bull), S20 | 20 | markeringar 2, MPR 2,00, 2/3 = 66,7 % (A6) |
| T65 | stege 3 omg. | 20,1,18 \| 4,13,6 \| 10,15,2 (alla S), stanna | Stege | 9 markeringar, 9 pilar, MPR 3,00, 100,0 %, 89 p |
| T65b | stege med D/T | T20,D1,S18, stanna | Stege | 6 markeringar, 3 pilar, MPR 6,00, 100,0 %, 80 p |
| T66 | stege fel omg. 3 | 20,1,18 \| 4,13,6 \| 10,15,M | Stege | 6 markeringar, 9 pilar, MPR 2,00, 6/9 = 66,7 %, 0 p (A7) |
| T67 | stege fel omg. 2 | 20,1,18 \| 4,13,13 | Stege | 3 markeringar, 6 pilar, MPR 1,50, 50,0 %, 0 p |
| T68 | stege full | T53 | Stege | 21 markeringar, 21 pilar, MPR 3,00, 100,0 %, 235 p |
| T69 | match (2 rundor) | runda 1 = T59 (3 pilar, 4 mark., 2 träffar). Runda 2 = T65 (9 pilar, 9 mark., 9 träffar) | – | MPR = 13 × 3 / 12 = 3,25. Träff = 11/12 = 91,7 %. Snitt = (80 + 89)/2 = 84,5 |
| T70 | match (3 rundor) | T61 (170 p), T63 (0 p), T66 (0 p): pilar 3 + 3 + 9 = 15, mark. 6 + 0 + 6 = 12, träffar 3 + 0 + 6 = 9 | – | MPR = 12 × 3 / 15 = 2,40. Träff = 9/15 = 60,0 %. Snitt = 170/3 = 56,7 |

### 8.7 Matchslut och vinnare

| id | kategori | indata | förväntat |
|---|---|---|---|
| T71 | vinnare | A 500, B 480 (alla 21 rundor spelade) | A vinner |
| T72 | delad vinst | A 500, B 500, C 400 | A och B delar på vinsten |
| T73 | trippel lika | A 450, B 450, C 450 | A, B och C delar på vinsten |
| T74 | ej slut | A har spelat 21 rundor, B har spelat 20 | Matchen pågår, och ingen vinnare utses |
| T75 | en spelare | A 300 | A är matchens vinnare (A15), men det ger ingen vinst i statistiken |
