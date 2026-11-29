# Designspec – Shanghai 21

Status: version 1 (2026-11-29). Underlag: `docs/krav.md`. Frontend bygger direkt efter detta dokument.
Målenhet: Samsung Galaxy S25, 412 × 915 CSS-px, stående, installerad PWA (standalone). En enhet delas av alla spelare.

## 0. Designprinciper

1. **Två tryck per pil.** Siffra och sedan S/D/T. Miss tar ett tryck. Inget annat steg krävs normalt.
2. **Tummen styr.** All inmatning ligger i skärmens nedre 60 %. Resultattavlan ovanför är bara till för att läsas.
3. **Ångra finns alltid** på samma plats (nedre raden) och fungerar i flera steg, även bakåt över turbyten.
4. **Ingen information visas enbart med färg.** Status visas också med symbol, text, mönster eller ram, till exempel ▶ för aktiv spelare, ✓ och snedstreck för upptagna fält, "LÅST" för stegen och en krona för ledaren.
5. **Läsbart på armlängds avstånd.** Siffror använder `font-variant-numeric: tabular-nums`, poängen står i fetstil och mönstret är mörk text på ljus bakgrund eller tvärtom, med hög kontrast.
6. **Offline först.** Bara systemtypsnitt, inga externa resurser och inga ljudfiler. Ljud genereras med Web Audio.

---

## 1. Designtokens (CSS-variabler)

Tokens läggs i `src/styles/tokens.css`. Temat sätts med `data-theme` på `<html>`, där `pub` är standard. Temabytet sparas i inställningarna och uppdaterar även `<meta name="theme-color">`.

### 1.1 Gemensamma tokens (oberoende av tema)

```css
:root {
  /* Typsnitt – systemstack, fungerar offline */
  --font-ui: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif;
  --font-num: var(--font-ui);            /* används med tabular-nums */

  /* Typskala (px-värden i rem, bas 16 px) */
  --fs-xs: 0.75rem;    /* 12 – kolumnrubriker, hjälptext */
  --fs-sm: 0.875rem;   /* 14 – sekundär text, chips */
  --fs-md: 1rem;       /* 16 – brödtext, knappetiketter */
  --fs-lg: 1.25rem;    /* 20 – rubriker, poäng i tavla (fet) */
  --fs-xl: 1.75rem;    /* 28 – sifferknappar */
  --fs-2xl: 2.25rem;   /* 36 – S/D/T-knappar, Stanna/Fortsätt-värde */
  --fs-3xl: 3rem;      /* 48 – vinnarpoäng, "SHANGHAI" */

  --fw-normal: 400;
  --fw-semibold: 600;
  --fw-bold: 700;
  --fw-black: 800;
  --lh-tight: 1.1;
  --lh-normal: 1.4;

  /* Avstånd – 4 px-bas */
  --sp-0: 0;
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-5: 24px;
  --sp-6: 32px;
  --sp-7: 48px;

  /* Träffytor */
  --tap-min: 48px;          /* absolut minimum för allt tryckbart */
  --tap-num-h: 64px;        /* sifferknapp, höjd */
  --tap-bottom-h: 64px;     /* Miss/Stege/Ångra-raden */
  --tap-sdt-h: 112px;       /* S/D/T-knappar */
  --gap-grid: 6px;

  /* Radier */
  --r-sm: 6px;
  --r-md: 10px;
  --r-lg: 16px;
  --r-pill: 999px;

  /* Rörelse */
  --dur-fast: 120ms;
  --dur-med: 240ms;
  --dur-slow: 600ms;
  --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
  --ease-pop: cubic-bezier(0.34, 1.56, 0.64, 1);

  /* Lager */
  --z-sheet: 20;
  --z-toast: 30;
  --z-effect: 40;

  /* Spelvy-layout */
  --sb-row-h: 28px;         /* resultattavlans rad vid 8 spelare */
  --sb-row-h-max: 44px;     /* radhöjd vid få spelare */
  --header-h: 48px;
}

@media (prefers-reduced-motion: reduce) {
  :root { --dur-fast: 0ms; --dur-med: 0ms; --dur-slow: 0ms; }
}
```

### 1.2 Tema "Pub" (mörkt, darttavlans färger)

```css
:root, [data-theme="pub"] {
  color-scheme: dark;
  --c-bg:            #121512;  /* nästan svart, grön ton */
  --c-surface:       #1C221D;  /* kort, resultattavla */
  --c-surface-2:     #2A322C;  /* knappar */
  --c-surface-taken: #161A17;  /* upptaget fält (plus snedrandmönster) */
  --c-text:          #F3EBD3;  /* krämvit */
  --c-text-muted:    #B5AE98;
  --c-border:        #6E7A70;  /* komponentkant mot bg/surface */

  --c-green:         #1E6B3A;  /* tavlans grön – fyllnad med krämtext */
  --c-green-bright:  #3FA35F;  /* kanter, fokus, stor text */
  --c-red:           #B0182B;  /* tavlans röd – fyllnad med krämtext */
  --c-red-bright:    #FF6B6B;  /* fel-/varningstext på mörkt */
  --c-gold:          #F2C14E;  /* mål, Shanghai, ledare – mörk text på */
  --c-on-fill:       #F3EBD3;  /* text på grön/röd fyllnad */
  --c-on-gold:       #121512;

  --c-primary:       var(--c-green);
  --c-primary-border:var(--c-green-bright);
  --c-target:        var(--c-gold);   /* "Mål"-ring */
  --c-focus:         var(--c-gold);
  --c-danger-fill:   var(--c-red);
  --c-danger-text:   var(--c-red-bright);

  /* Tavla (SVG) */
  --board-a:         #232823;
  --board-b:         #2E352F;
  --board-line:      #121512;
  --board-label:     #F3EBD3;

  --taken-stripes: repeating-linear-gradient(135deg,
      transparent 0 6px, rgba(243,235,211,0.08) 6px 8px);

  --shadow-1: 0 1px 2px rgba(0,0,0,0.6);
  --shadow-2: 0 4px 12px rgba(0,0,0,0.55);
  --shadow-sheet: 0 -8px 24px rgba(0,0,0,0.6);
  --theme-color: #121512;
}
```

### 1.3 Tema "Ljust" (minimalistiskt)

```css
[data-theme="ljust"] {
  color-scheme: light;
  --c-bg:            #FAFAF7;
  --c-surface:       #FFFFFF;
  --c-surface-2:     #EEEEE8;
  --c-surface-taken: #E2E2DA;
  --c-text:          #1A1C1A;
  --c-text-muted:    #5C605A;
  --c-border:        #8A8F86;

  --c-green:         #1E6B3A;
  --c-green-bright:  #1E6B3A;  /* samma i ljust tema, räcker mot ljus bg */
  --c-red:           #B0182B;
  --c-red-bright:    #B0182B;
  --c-gold:          #F2C14E;  /* endast fyllnad med mörk text */
  --c-on-fill:       #FFFFFF;
  --c-on-gold:       #1A1C1A;

  --c-primary:       var(--c-green);
  --c-primary-border:var(--c-green);
  --c-target:        #8A5A00;  /* mörk bärnsten – ring och "MÅL"-text */
  --c-focus:         #1E6B3A;
  --c-danger-fill:   var(--c-red);
  --c-danger-text:   var(--c-red);

  --board-a:         #FFFFFF;
  --board-b:         #EEEEE8;
  --board-line:      #8A8F86;
  --board-label:     #1A1C1A;

  --taken-stripes: repeating-linear-gradient(135deg,
      transparent 0 6px, rgba(26,28,26,0.08) 6px 8px);

  --shadow-1: 0 1px 2px rgba(0,0,0,0.12);
  --shadow-2: 0 4px 12px rgba(0,0,0,0.12);
  --shadow-sheet: 0 -8px 24px rgba(0,0,0,0.14);
  --theme-color: #FAFAF7;
}
```

### 1.4 Spelarfärger (samma i båda teman)

Spelarfärger används **bara** som en färgprick på 12 px och en vänsterkant på 4 px intill namnet. Namnet skrivs alltid i `--c-text`. Färgerna är valda så att de har minst 3:1 kontrast mot båda temanas bakgrund (WCAG 1.4.11), med luminans mellan cirka 0,19 och 0,27.

```css
:root {
  --pc-1: #E0383E; /* Röd    – 4,2:1 pub / 4,2:1 ljust */
  --pc-2: #2E9E4F; /* Grön   – 5,4 / 3,3 */
  --pc-3: #3A7BD5; /* Blå    – 4,4 / 4,0 */
  --pc-4: #D9711A; /* Orange – 5,5 / 3,2 */
  --pc-5: #9B59D0; /* Lila   – 4,1 / 4,2 */
  --pc-6: #1A9A9A; /* Turkos – 5,4 / 3,3 */
  --pc-7: #D9488F; /* Rosa   – 4,6 / 3,8 */
  --pc-8: #A8841A; /* Ockra  – 5,2 / 3,4 */
}
```

Varje profil har en unik färg. Färgerna har svenska namn som visas i färgväljaren och läses upp av skärmläsare.

### 1.5 Kontrasttabell (beräknad, WCAG 2.x)

| Par | Pub | Ljust | Krav |
|---|---|---|---|
| Text / bg | 15,4 | 16,4 | 4,5 |
| Text / surface-2 (knapp) | 11,1 | 14,7 | 4,5 |
| Muted text / bg | 8,3 | 6,1 | 4,5 |
| Muted text / surface-2 | 6,0 | 5,5 | 4,5 |
| Muted text / surface-taken (upptaget fält) | 7,9 | 4,9 | 4,5 |
| On-fill / grön `#1E6B3A` (primärknapp, stege-sektor) | 5,5 | 6,5 | 4,5 |
| On-fill / röd `#B0182B` (Stege LÅST, aktuell pil) | 5,9 | 7,0 | 4,5 |
| Mörk text / guld `#F2C14E` (Shanghai-bricka) | 11,0 | 10,2 | 4,5 |
| Danger-text / bg | 6,6 | 6,7 | 4,5 |
| Danger-text / surface-2 | 4,8 | 6,0 | 4,5 |
| Grön-bright / bg (kant, fokus) | 5,8 | 6,2 | 3 |
| Target-ring / surface-2 | 7,9 | 5,1 | 3 |
| Border / bg | 4,1 | 3,2 | 3 |
| Spelarfärger / bg | ≥4,1 | ≥3,2 | 3 |

Regler:
- Text på röd eller grön fyllnad ska vara minst 16 px och fet.
- Grön fyllnad mot pub-bakgrunden har bara 2,8:1. Gröna och röda fyllda knappar i pub-temat får därför alltid en kant på 1–2 px i `--c-green-bright` respektive `--c-red-bright`.
- Guld används aldrig som text eller kant i ljust tema, eftersom kontrasten då är för låg. Där ersätts det av `--c-target`.

### 1.6 Typografi i praktiken

| Element | Storlek | Vikt | Övrigt |
|---|---|---|---|
| Sifferknapp | `--fs-xl` (28) | 800 | tabular-nums |
| S/D/T-knapp | `--fs-2xl` (36) + poäng `--fs-md` | 800 | |
| Resultattavla, poäng | 17 px | 700 | tabular-nums, högerjusterad |
| Resultattavla, övriga kolumner | 15 px | 400 | tabular-nums, högerjusterad |
| Resultattavla, namn | 15 px | 600, aktiv 800 | klipps med ellipsis |
| Kolumnrubriker | `--fs-xs` | 600 | versaler, muted |
| Rubrik (skärm) | `--fs-lg` | 700 | |

Decimaler skrivs med komma, till exempel "44,6" och "1,43". Procent skrivs med mellanslag, "48 %". Talen formateras med `Intl.NumberFormat('sv-SE')`.

### 1.7 Globala PWA-regler

```css
html, body { height: 100dvh; overscroll-behavior: none; }
body {
  background: var(--c-bg); color: var(--c-text); font-family: var(--font-ui);
  -webkit-tap-highlight-color: transparent;
  padding: env(safe-area-inset-top) env(safe-area-inset-right)
           env(safe-area-inset-bottom) env(safe-area-inset-left);
}
button, [role="button"] { touch-action: manipulation; min-height: var(--tap-min); min-width: var(--tap-min); }
.num { font-variant-numeric: tabular-nums; }
:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
```

- Manifestet ska ha `display: standalone` och `orientation: portrait`. `theme_color` sätts till `#121512`. Vid temabyte uppdateras `<meta name="theme-color">` från `--theme-color`.
- Ingen textmarkering på spelknappar (`user-select: none`).
- Knappar ger återkoppling när de trycks ned. `:active` skalar till 0,96 och mörkar med 8 %, i 80 ms. Vid reduced motion används bara mörkningen.

---

## 2. Navigering och flöden

```
Start ──┬─ Fortsätt match ─────────────────────────────┐
        ├─ Ny match → Matchstart (deltagare, ordning) ─┴→ Spelvy ⇄ Fältval / Stege-läge
        │                                                   └→ Matchslut → (Revansch | Start)
        ├─ Statistik (flikar: Spelare | Topplista | Inbördes | Utveckling)
        ├─ Spelare (lista → redigera)
        └─ Inställningar
```

- Undersidor har en topprad på 48 px med "‹ Tillbaka" till vänster, med en träffyta på 48 × 48 px. Androids bakåtgest gör samma sak.
- Bakåtgesten i Spelvyn avslutar inte matchen. Den öppnar menyn "Pausa / Till start" och matchen sparas alltid. Därför fungerar inte gesten som ett ångra.
- Dialoger och val visas som **bottenark** som glider upp från nederkanten, så att de alltid ligger inom tumavstånd. Ett ark kan stängas med ett tryck utanför eller med "Avbryt". Ett obligatoriskt val, till exempel fältval, saknar stängning utanför och har i stället "‹ Ändra pilar".

### 2.1 Start

```
┌──────────────────────────────────────────┐
│                                          │
│            SHANGHAI 21                   │  logotyp: tavelsegment-ikon + text
│                                          │
│                                          │
│                                          │
│ ┌──────────────────────────────────────┐ │
│ │ ▶  Fortsätt match                    │ │  primär (grön), 72 px hög
│ │    Runda 9/21 · Anna, Bertil, Cissi  │ │  visas bara om en match pågår
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ +  Ny match                          │ │  primär om ingen match pågår,
│ └──────────────────────────────────────┘ │  annars sekundär. 64 px
│ ┌─────────────────┐ ┌──────────────────┐ │
│ │ Statistik       │ │ Spelare          │ │  64 px
│ └─────────────────┘ └──────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ Inställningar                        │ │  56 px
│ └──────────────────────────────────────┘ │
└──────────────────────────────────────────┘
```

- Knapparna ligger i den nedre halvan. Logotypen fyller den övre.
- Väljer man "Ny match" medan en match pågår visas ett bottenark: "En match pågår. Starta ny och avbryt den pågående?" med valen [Avbryt] och [Starta ny], där Starta ny visas med danger-kant. En avbruten match räknas inte i statistiken.
- Finns inga spelarprofiler leder "Ny match" först till Spelare med texten "Lägg till minst en spelare".

### 2.2 Spelare (upp till 8 profiler)

```
┌──────────────────────────────────────────┐
│ ‹ Tillbaka        Spelare          5 / 8 │
├──────────────────────────────────────────┤
│ ┃● Anna                         Ändra ›  │  56 px rad, hela raden tryckbar
│ ┃● Bertil                       Ändra ›  │  ┃ = 4 px kant i spelarfärg
│ ┃● Cissi                        Ändra ›  │  ● = färgprick 12 px
│ ┃● David                        Ändra ›  │
│ ┃● Eva                          Ändra ›  │
│                                          │
│ ┌──────────────────────────────────────┐ │
│ │ +  Lägg till spelare                 │ │  vid 8: inaktiv + texten
│ └──────────────────────────────────────┘ │  "Max 8 spelare"
└──────────────────────────────────────────┘
```

Redigera eller lägg till öppnar ett bottenark:

```
┌──────────────────────────────────────────┐
│ Ny spelare                               │
│ Namn                                     │
│ ┌──────────────────────────────────────┐ │
│ │ Anna_                                │ │  max 12 tecken, unikt namn
│ └──────────────────────────────────────┘ │
│ Färg                                     │
│  (✓)  ( )  ( )  (A)  ( )  ( )  (B)  ( )  │  8 rutor à 48×48 px i 2 rader om 4
│  Röd  Grön Blå  Orange …                 │  ✓ = vald, bokstav = tagen av annan
│                                          │
│ [ Ta bort ]                  [  Spara  ] │  Ta bort: danger-text, bekräftas
└──────────────────────────────────────────┘
```

- Färgrutorna läggs i 2 rader om 4. Den valda rutan har ✓ och en ram på 3 px i `--c-text`. En ruta som en annan spelare redan har är inaktiv och visar den spelarens initial. Den nya spelaren får automatiskt första lediga färgen.
- Profiler som ingår i en pågående match kan inte tas bort. När en spelare tas bort ligger dennes statistik kvar i historiken under namnet.
- Validering: tomt namn och dubblettnamn ger feltext under fältet i `--c-danger-text`, inledd med "!".

### 2.3 Matchstart: deltagare och ordning

```
┌──────────────────────────────────────────┐
│ ‹ Tillbaka        Ny match               │
├──────────────────────────────────────────┤
│ Välj deltagare (tryck)                   │
│ [✓ Anna] [✓ Bertil] [  Cissi] [✓ David]  │  chips 48 px, vald = fylld + ✓
│ [  Eva ]                                 │
│                                          │
│ Startordning (dra i ≡ eller använd ▲▼)   │
│ ┌──────────────────────────────────────┐ │
│ │ 1  ┃● Anna                ▲  ▼   ≡  │ │  56 px rad
│ │ 2  ┃● David               ▲  ▼   ≡  │ │  ▲▼ = 48×48 knappar
│ │ 3  ┃● Bertil              ▲  ▼   ≡  │ │  ≡ = draghandtag 48×56
│ └──────────────────────────────────────┘ │
│ [ Slumpa ordning ]                       │
│                                          │
│ ┌──────────────────────────────────────┐ │
│ │        Starta match (3 spelare)      │ │  primär 64 px, längst ned
│ └──────────────────────────────────────┘ │
└──────────────────────────────────────────┘
```

- Deltagare läggs till sist i ordningslistan när de väljs. Förvalt är de spelare som var med i förra matchen, i samma ordning.
- Dra: man börjar dra direkt i ≡-handtaget. Annars, och för långt tryck på raden, gäller en tröskel på 250 ms så att vanlig scroll inte störs. Den lyfta raden får `--shadow-2`, skalas till 1,02 och lämnar en streckad platshållare. Implementeras med pointer events och utan bibliotek. Ett bibliotek som dnd-kit är också ok.
- ▲ och ▼ finns som alternativ till dragningen och för tillgänglighet. ▲ är inaktiv på första raden och ▼ på sista.
- Knappen "Starta match" är inaktiv när ingen deltagare är vald. En spelare räcker för att starta, och spelar då ensam.

### 2.4 Matchslut

```
┌──────────────────────────────────────────┐
│              Matchen är slut             │
│                                          │
│        ♛  ANNA VANN  ♛                   │  ♛ = krona-ikon (SVG), fs-3xl poäng
│              612 p                       │  delad vinst: "DELAD VINST – Anna
│                                          │  och David, 612 p"
│  Plac  Spelare        Poäng Snitt MPR  % │
│  1.  ♛┃● Anna          612  29,1 1,52 51 │
│  2.   ┃● David         588  28,0 1,40 47 │
│  3.   ┃● Bertil        541  25,8 1,31 44 │
│                                          │
│  Shanghai: Anna ×1 · Stege: David 108 p  │  höjdpunkter, en rad var
│  Bästa runda: Anna 130 p (20, Shanghai)  │
│                                          │
│ [ Visa protokoll ]                       │
│ ┌──────────────────┐ ┌─────────────────┐ │
│ │ Till start       │ │ Revansch        │ │  Revansch = primär: samma
│ └──────────────────┘ └─────────────────┘ │  spelare, samma ordning
└──────────────────────────────────────────┘
```

- Placeringen anges med siffra, inte bara med färg. Lika poäng ger samma placering, till exempel "1." och "1.", och nästa placering blir 3.
- Vinsteffekten (se 4.5) spelas en gång när vyn öppnas.
- Ångra syns i 10 s, som en textknapp högst upp till vänster: "↶ Ångra sista rundan". Den tar spelet tillbaka till sista fältvalet ifall något blev fel. Därefter sparas matchen i statistiken.

### 2.5 Protokoll (från spelvyn och matchslut)

Visas som helskärmsark med en tabell som går att scrolla. Raderna är 1–20 och Stege, med summan i en fast nedersta rad. Det finns en kolumn per spelare, och kolumnrubriken är en färgprick med initial och namn. Cellerna visar poäng eller "–", och för en strykning "0 ✗". Shanghai markeras "S+50" och stegen "×9" för antal pilar. Den aktiva spelarens kolumn har en ram. Bara att läsa.

### 2.6 Statistik

Fyra flikar som en segmenterad kontroll längst upp, 48 px hög: **Spelare | Topplista | Inbördes | Utveckling**.

**Spelare:** välj spelare via chips och se nyckeltal.

```
┌──────────────────────────────────────────┐
│ ‹ Tillbaka       Statistik               │
│ [Spelare][Topplista][Inbördes][Utveckl.] │
│ [●Anna] [●Bertil] [●Cissi] …             │  chips, scroll i sidled
├──────────────────────────────────────────┤
│  Matcher 24    Vinster 9 (38 %)          │  nyckeltal i 2 kolumner,
│  Snittpoäng 541   Bästa match 688        │  stora tal (fs-lg, fet)
│  MPR 1,38     Träff % 46 %               │
│  Shanghai 3   Bästa stege 156 p          │
│                                          │
│  Träff % per siffra                      │
│   1 ███████░░░ 68 %                       │  horisontella staplar
│   2 █████░░░░░ 51 %                       │  med alltid utskrivet värde
│   …                                      │
│  20 ████░░░░░░ 41 %                       │
│  St ██░░░░░░░░ 22 % lyckade              │
└──────────────────────────────────────────┘
```

**Topplista:** tabell med spelarna sorterade, och sorteringen väljs i en dropdown. Möjliga val är Vinster (standard), Vinst-%, Snittpoäng, Bästa match, MPR och Träff %. Placeringen står som siffra. Under listan visas rekordrader: "Högsta match", "Flest Shanghai" och "Längsta stege".

**Inbördes:** välj två spelare med två dropdowns, A och B.

```
│  Anna  vs  David                         │
│   7  –  5   (12 möten)                   │  stora tal
│  Snitt i mötena: 552 / 538               │
│  Senaste: V V F V F                      │  V/F som bokstäver, inte bara färg
```

Under detta finns en matris (n × n) med "vinster–förluster" i varje cell. Diagonalen visar "–". Matrisen kan scrollas i sidled om spelarna är fler än 4.

**Utveckling:** ett SVG-linjediagram.
- X-axeln är matchnummer eller datum och y-axeln är poäng.
- Varje spelare får en linje i sin färg, och linjerna skiljs även åt med **olika markörformer**: ●, ■, ▲, ◆, ▼, ★, ✚ och ✖, med samma index som färgen.
- Linjerna slutar med en etikett som visar namnet.
- Chips över diagrammet slår på och av spelare.
- Mätvärdet går att växla mellan Poäng, Snitt (glidande medel över 5 matcher), MPR och Träff %.
- Ett tryck på en punkt visar en tooltip med datum och värde.
- Knappen "Visa som tabell" ger samma data som tabell, för tillgänglighet och läsbarhet.
- Rutnätslinjerna har färgen `--c-border` med opacitet 0,4.
- Inget diagrambibliotek krävs. Diagrammet ritas med en `viewBox` i full bredd och 240 px hög.

### 2.7 Inställningar

```
┌──────────────────────────────────────────┐
│ ‹ Tillbaka       Inställningar           │
├──────────────────────────────────────────┤
│ Tema            [ Pub ● | ○ Ljust ]      │  segmenterad, 48 px
│ Ljud                            [ På  ]  │  switchar 48 px höga träffytor
│ Effekter (animationer)          [ På  ]  │  hjälptext: "Följer systemets
│                                          │  'minska rörelse'"
│ Vibration                       [ På  ]  │
│ Håll skärmen tänd under match   [ På  ]  │  Screen Wake Lock API
│ Ångra-knapp placering [Höger | Vänster]  │  spegelvänder nedre raden
├──────────────────────────────────────────┤
│ Data                                     │
│ [ Exportera backup (JSON) ]              │  laddar ner shanghai21-ÅÅÅÅMMDD.json
│ [ Importera backup … ]                   │  filväljare → bekräftelseark
│ [ Radera all data ]                      │  danger, kräver bekräftelse
│ Version 1.0.0                            │
└──────────────────────────────────────────┘
```

- Switcharna har texten "På" eller "Av" intill sig, så att läget inte bara visas med position och färg. De byggs som `role="switch"` med `aria-checked`.
- **Import** visar först ett bottenark som sammanfattar filen och väntar på bekräftelse: "Filen innehåller 6 spelare och 48 matcher (senaste 2026-11-20). All nuvarande data ersätts. [Avbryt] [Ersätt data]". En ogiltig fil ger ett felmeddelande, och befintlig data rörs inte.
- **Radera all data** kräver två steg: först ett bottenark och sedan en knapp med texten "Radera allt".
- Wake Lock begärs när spelvyn öppnas och släpps när man lämnar den. Låset begärs igen vid `visibilitychange`. Saknas stöd för API:et döljs raden.

---

## 3. Spelvyn

### 3.1 Höjdbudget (S25, standalone)

Den användbara höjden är ungefär 840 px, när statusfältet (cirka 40 px) och gestfältet (cirka 30 px) är borträknade. Layouten ska bygga på `100dvh` och safe-area-insets och inte på fasta pixelvärden.

| Del | Höjd (8 spelare) |
|---|---|
| Topprad | 48 |
| Resultattavla: rubrikrad 20 + 8 × 28 | 244 |
| Rundinfo: mål och pilar 44 + fältremsa 2 × 24 | 92 |
| Sifferrutnät: 4 × 64 + 3 × 6 | 274 |
| Nedre rad (Miss / Stege / Ångra) | 64 |
| Mellanrum: 4 × 8, plus 2 × 8 sidmarginal upptill/nedtill | 48 |
| **Summa** | **770** |

Det blir cirka 70 px över, och de fördelas så här:
- Vid färre än 8 spelare växer tavlans rader enligt `clamp(28px, (100dvh - 600px) / antal, 44px)`. Med 2–4 spelare blir raderna 44 px och texten 18 och 20 px.
- Resten av höjden går till sifferknapparna, upp till `--tap-num-h-max: 76px`.
- Inmatningsdelen förankras mot nederkant (flex `justify-content: flex-end`). Resultattavlan scrollar aldrig.

Bredd: 412 − 2 × 8 = 396 px. Sifferknapparna blir (396 − 4 × 6) / 5 = 74,4 px breda.

### 3.2 Skiss: normal inmatning (8 spelare)

```
┌────────────────────────────────────────────┐
│ ☰         Runda 7 / 21           Protokoll │ 48  ☰ = meny (Paus, Till start,
├────────────────────────────────────────────┤      Avsluta match)
│    SPELARE         POÄNG SNITT  MPR TRÄFF% │ 20
│╔▶┃● ANNA ♛          312  44,6 1,43  48 % ╗│ 28  aktiv: ▶ + fet + ram 2 px
│ ╚══════════════════════════════════════╝ │      + surface-2
│  ┃● Bertil          287  41,0 1,29  43 %  │ 28  ♛ = ledare (ikon, inte färg)
│  ┃● Cissi           270  38,6 1,14  38 %  │
│  ┃● David           266  44,3 1,50  52 %  │  (David har spelat 6 rundor)
│  ┃● Eva             251  41,8 1,17  40 %  │
│  ┃● Fredrik         240  40,0 1,00  35 %  │
│  ┃● Gunilla         233  38,8 1,33  44 %  │
│  ┃● Hampus          198  33,0 0,83  29 %  │
├────────────────────────────────────────────┤
│ Mål: [7]  lägsta lediga       Runda: 61 p │ 20  mål i target-färg
│ ┌──────────┐┌──────────┐┌──────────┐       │
│ │ 1  T20   ││ 2  S1    ││ 3   ·    │       │ 24 pilplatser, aktuell = ram
│ └──────────┘└──────────┘└──────────┘       │
│ ̶1̶ ̶2̶ ̶3̶  4 ̶5̶  6  7  8  9 10               │ 24  fältremsa, upptagna:
│ 11 12 ̶1̶3̶ 14 15 16 17 18 19 ̶2̶0̶  St        │ 24  genomstrukna + muted + ✓
├────────────────────────────────────────────┤
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐         │
│ │ 1✓ │ │ 2✓ │ │ 3✓ │ │ 4  │ │ 5✓ │         │ 64  ✓ + snedränder = upptaget
│ └────┘ └────┘ └────┘ └────┘ └────┘         │     (går ändå att trycka)
│ │ 6  │ │ 7◎ │ │ 8  │ │ 9  │ │ 10 │         │ 64  ◎ = föreslaget mål:
│ │ 11 │ │ 12 │ │ 13✓│ │ 14 │ │ 15 │         │     ram 3 px + "MÅL"
│ │ 16 │ │ 17 │ │ 18 │ │ 19 │ │ 20✓│         │ 64
├────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │
│ │   MISS   │ │  STEGE   │ │   ↶ ÅNGRA    │ │ 64
│ └──────────┘ └──────────┘ └──────────────┘ │
└────────────────────────────────────────────┘
```

### 3.2b Ändringar efter speltest (2026-11-29, ersätter motsvarande delar av 3.2–3.6)

- **Fältremsan är borttagen.** De små chipsen med lediga fält mellan resultattavlan och inmatningen finns inte längre, eftersom sifferknapparna redan visar vilka fält som är upptagna (✓, snedränder och poäng). Ytan går till inmatningen. Skärmläsare får fortfarande sammanfattningen "Lediga fält: …".
- **S/D/T-kortet ligger kvar efter varje pil** (reviderat efter användarens feedback; den fasta S/D/T-raden utgår). Kortet ser ut som S/D/T-arket i 3.5: ett eget kort ovanför nedre raden med rubriken "Pil 2 av 3:" och den valda siffran stort (48 px), till exempel "20", samt tre stora S/D/T-knappar med poängen.
  - Ett tryck på en siffra öppnar kortet. Ett tryck på S, D eller T registrerar pilen, och **kortet ligger kvar med samma siffra**, så nästa pil på samma siffra kräver bara ett tryck.
  - **Byte av siffra:** kortet täcker rutnätets nedre rader. Därför har det en tydlig knapp, **"✕ Byt siffra"**, uppe till höger, som stänger kortet och visar hela rutnätet. Därefter öppnar ett tryck på en ny siffra kortet med den siffran. Ett byte tar alltså två tryck plus S/D/T.
  - Miss, Ångra och Nästa i nedre raden syns och fungerar som vanligt medan kortet är öppet. Miss och Ångra eller rättning inom samma runda behåller kortet. Vid rättning heter rubriken "Ändrar pil N av 3".
  - Kortet stängs, och ingen siffra är förvald, när rundan är slut, när turen går vidare eller när fältvalet visas. Valet hör till turen och försvinner direkt vid turbyte.
  - I stegeläget används fortfarande S/D/T-arket på tavlan (3.9), med "✕ Stäng".
- **Nästa.** Nedre raden har fyra knappar: **Miss, Stege, Ångra och Nästa ›** (bredderna 1 : 1 : 1,25 : 1). Nästa ligger längst ner till höger, och med "Ångra till vänster" blir ordningen Ångra, Miss, Stege, Nästa.
  - Nästa fyller rundans återstående pilar med Miss och avslutar rundan, med fältval, strykning eller auto-val som vanligt. Med 0 pilar blir det 3 missar.
  - Ångra direkt efter Nästa tar bort alla missarna i **ett** steg, med etiketten "Ångra Nästa".
  - Nästa är avstängd i stegeläget, vid fältval och medan en pil rättas.
  - Vid 360 px är varje knapp i nedre raden minst 77 × 64 px.
- **Toasten** ligger överst i inmatningsytan, över pilplatserna som är tomma vid turbyte, och täcker inte S/D/T-kortet.

### 3.3 Resultattavlan

> **Beslut 2026-11-29 (ersätter kravet att alla 8 rader syns samtidigt):** Resultattavlan visar högst **5 spelarrader** och har en fast höjd. Vid fler än 5 spelare går den att scrolla. Vid varje turbyte scrollar den automatiskt så att den aktiva spelaren syns med 2 spelare ovanför och 2 under. Vid kanterna, alltså första och sista spelarna, visas de 5 närmaste. Scrollningen är mjuk, men vid `prefers-reduced-motion` eller när Effekter är av sker den direkt. Man kan scrolla manuellt, och vid nästa turbyte centreras den aktiva spelaren igen. En tonad kant med ▲ eller ▼ visar att det finns fler spelare ovanför eller under. Rubrikraden ligger kvar. Sifferrutnätet och stegetavlan behåller sin storlek. Om höjden ändå inte räcker krymper sifferrutnätet ned mot 48 px per rad, så att inget överlappar. Regeln i 3.9 att "bara den aktiva spelaren och ledaren" visas i stegeläget utgår.

- Kolumnerna i px: markör 16, färgkant och prick 16, namn flex (minst 96, ellipsis), Poäng 52, Snitt 52, MPR 44, Träff% 52. Samtliga tal är högerjusterade.
- **Aktiv spelare** visas med fyra oberoende signaler: ▶ i första kolumnen, namnet i fetstil (800), en ram på 2 px i `--c-green-bright` och bakgrunden `--c-surface-2`. Den aktiva raden läses också upp via `aria-current="true"`.
- **Ledare** får en krona-ikon på 14 px efter namnet. Vid lika poäng får alla ledare kronan. Före första avslutade rundan visas ingen ledare.
- Definitioner, som spellogiken ska exponera:
  - **Poäng** är summan inklusive Shanghai-bonus.
  - **Snitt** är poäng per avslutad runda. Det har en decimal och visas som "–" innan första rundan är avslutad.
  - **MPR** är markeringar per avslutad runda och har två decimaler.
  - **Träff%** är andelen pilar som träffade den valda siffran (eller stegen), räknat på alla kastade pilar. Värdet anges i hela procent.
- Rundans poäng räknas in först när fältet är valt. Den aktiva spelarens poäng kan få en preliminär suffix i muted text, till exempel "312 +61". Den visas bara när det finns plats, alltså vid högst 6 spelare.
- Ett tryck på tavlan öppnar Protokoll. Det är en sekundär funktion och kräver ingen stor träffyta, men hela tavlan är träffytan.

### 3.4 Rundinfo

- **Mål**: den lägsta lediga siffran visas som en bricka med ram i `--c-target` och texten "Mål: 7". Sifferknappen för målet får samma ram plus etiketten "MÅL" i 10 px versaler. Målet är bara ett förslag och påverkar inte poängen. När alla siffror är tagna och bara Stege återstår visas "Mål: Stege".
- **Pilplatser**: tre rutor på 1/3 av bredden vardera. De visar platsnummer och värde, till exempel "T20", "S1", "Miss" eller "St D18" för en stegpil. Multiplikatorn räknas i stegens poäng och i MPR. Under varje ruta står poängen för pilen i muted text, om det finns plats.
  - Nästa tomma ruta har ram och en blinkande markör. Vid reduced motion är markören fast.
  - **Rätta**: ett tryck på en ifylld ruta markerar den med "Ändrar pil 2" och danger-ram. Nästa inmatning ersätter den pilen, och sedan fortsätter inmatningen på nästa tomma ruta.
- **Runda: 61 p** visar rundans preliminära summa för den siffra som ger mest bland de lediga, eller summan av alla träffar om inget är bestämt. Den är bara informativ.
- **Fältremsan** visar 1–20 och St i två rader, med chips på 34 × 24 px som inte är tryckbara. Ett upptaget fält visas genomstruket, i muted text och med ett litet ✓. Ett strykt fält visas som "✗". En skärmläsare får sammanfattningen "Lediga fält: 4, 6, 7 …".

### 3.5 Sifferknappar och S/D/T

- Rutnätet har 5 × 4 knappar med siffrorna 1–20 i stigande ordning, vilket är lättast att hitta.
- Ledig knapp: bakgrund `--c-surface-2`, kant 1 px `--c-border` och siffran i `--c-text`, 28 px med vikt 800.
- **Upptagen knapp**: bakgrund `--c-surface-taken` med `--taken-stripes`, siffran i `--c-text-muted` och ett ✓ i övre högra hörnet. Den sparade poängen står med 11 px längst ner, till exempel "60". Knappen är **fullt tryckbar**, eftersom pilen kan ha träffat den siffran.
- När man trycker på en siffra öppnas **S/D/T-arket**. Det täcker hela rutnätets yta, alltså 274 px precis ovanför nedre raden, och glider in på 120 ms.

```
├────────────────────────────────────────────┤
│  Pil 2 av 3:  20                  ✕ Stäng │ 48  ✕ = 48×48 träffyta
│ ┌────────────┐┌────────────┐┌────────────┐ │
│ │            ││            ││            │ │
│ │     S      ││     D      ││     T      │ │ 160  fs-2xl, vikt 800
│ │    20 p    ││    40 p    ││    60 p    │ │
│ │            ││            ││            │ │
│ └────────────┘└────────────┘└────────────┘ │
│ Siffran 20 är upptagen – pilen räknas      │ 24  visas bara om upptagen
│ ändå i rundan                              │
├────────────────────────────────────────────┤
│ │   MISS   │ │  STEGE   │ │   ↶ ÅNGRA    │ │  nedre raden ligger kvar
```

- Pilen registreras när man trycker på S, D eller T. Då stängs arket direkt och nästa pilplats blir aktiv. Varje pil kräver alltså två tryck.
- De tre knapparna ser likadana ut. Bokstaven och poängen skiljer dem åt, inte färgen.
- Ett tryck på ✕, på Ångra eller på bakåtgesten stänger arket utan att registrera något.
- **Miss** registrerar en miss med ett tryck. Bull räknas också som miss. Etiketten är "MISS" med underraden "(även bull)" i 11 px.
- Efter den tredje pilen öppnas **Fältval** (se 3.7) automatiskt.

### 3.6 Nedre raden

- Tre knappar på 64 px höjd fördelade på bredden 1 : 1 : 1,3, med Ångra bredast. I högerläget ligger Ångra till höger. Inställningen "Ångra-knapp placering" spegelvänder raden.
- **Ångra** finns alltid och tar ett steg bakåt i taget, i den här ordningen:
  1. senaste pilen i rundan
  2. senaste fältvalet, vilket återöppnar Fältval med samma pilar
  3. föregående spelares runda, på samma sätt
  - Ångra är inaktiv först när matchen ligger på sin första pil. Etiketten säger vad som ångras, till exempel "↶ Ångra T20" eller "↶ Ångra Bertils val", med 11 px underrad.
- **Stege** är en växlingsknapp med `aria-pressed`.
  - Oaktiverad: kontur.
  - **Låst**: fylld med `--c-danger-fill`, kant i `--c-red-bright`, låsikon och texten "STEGE · LÅST". Knappen ser intryckt ut, med inset-skugga och 2 px lägre innehåll.
  - När stegen redan är använd eller struken är knappen inaktiv och visar "Stege ✓ 62" eller "Stege ✗".

### 3.7 Fältval efter rundan

Efter tre pilar räknar spellogiken ut vilka fält som är **möjliga**:
- de lediga siffror som pilarna träffade
- Stege, om stegen är ledig och de tre pilarna är grannar
- om listan blir tom: strykning, se 3.8

**Exakt ett möjligt fält** ger automatisk turövergång:
- En toast visas i 2,5 s ovanför nedre raden: "Anna: 20 → 80 p   [↶ Ångra]". Toasten har `aria-live="polite"`.
- Toastens Ångra och den vanliga Ångra-knappen gör samma sak.
- Därefter blir nästa spelares rad aktiv. Raden markeras under 240 ms (se 4.0), och namnet visas en kort stund i pilplatsraden: "Tur: Bertil".

**Flera möjliga fält** visas i ett bottenark som ersätter rutnätet. Arket är obligatoriskt.

```
├────────────────────────────────────────────┤
│ Välj fält för rundan        T20 · S20 · D20│ 32  rundans pilar som påminnelse
│ ┌────────────────────────────────────────┐ │
│ │ 20      120 p  ★ SHANGHAI +50 = 170 p  │ │ 64  bäst först, guldbricka
│ └────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ │
│ │ Stege    39 p  (kan förlängas)         │ │ 64  bara om grannar
│ └────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ │
│ │ 1        1 p                           │ │ 64
│ └────────────────────────────────────────┘ │
│ [ ‹ Ändra pilar ]                          │ 48  = Ångra senaste pil
├────────────────────────────────────────────┤
│ │   MISS   │ │  STEGE   │ │   ↶ ÅNGRA    │ │  Miss/Stege inaktiva här
```

- Alternativen sorteras med högst poäng först, och det första förväljs inte. Ett tryck räcker för att välja, utan extra bekräftelse, eftersom Ångra finns.
- Varje rad visar fältnamn, poäng och vad raden innebär. Shanghai visas med en guldbricka och texten "SHANGHAI +50". Det syns alltså i text och inte bara som färg.
- Väljer man **Stege** här öppnas Stanna/Fortsätt-arket (se 3.9) med de tre pilarna som första omgång.
- Ett tryck på en pilplats fungerar som rättning även här.

### 3.8 Strykning

Om ingen pil träffade ett ledigt fält, och pilarna inte bildar en stege, visas strykningsarket. Det gäller också när alla tre pilarna är miss.

```
├────────────────────────────────────────────┤
│ ✗ Inget ledigt fält träffat                │
│ Välj ett fält att stryka (0 p)             │
│ [ 4 ] [ 6 ] [ 7 ] [ 8 ] [ 9 ]              │ 56 px knappar, bara lediga fält
│ [10 ] [11 ] [12 ] [14 ] [15 ]              │
│ [16 ] [17 ] [18 ] [19 ] [ St ]             │
│ [ ‹ Ändra pilar ]                          │
```

- Appen föreslår att lägsta lediga siffra stryks och markerar den knappen med etiketten "Förslag" och en ram i `--c-target`. Stege föreslås aldrig. Förslaget är inte förvalt.
- Inget fält stryks förrän man har tryckt. Efter valet visas toasten "Anna strök 4 (0 p)   [↶ Ångra]".
- Att stryka Stege är tillåtet. Tavlan visar det som "St ✗". Se öppen fråga F2.

### 3.9 Stege-läget

#### Två vägar in

1. **Låsa Stege först eller mitt i rundan.** Ett tryck på STEGE låser knappen, och inmatningsytan byts mot tavlan. Pilar som redan är inmatade med S/D/T i rundan behålls och visas på tavlan.
2. **Upptäckas i efterhand.** Spelaren kastar och matar in som vanligt med S/D/T. Om de tre pilarna är grannar finns "Stege 39 p" (summan av pilarna) med i Fältval (3.7). Väljer man den öppnas Stanna/Fortsätt-arket, och "Fortsätt" byter till tavlan.

#### Skiss: tavlan

Rutnät och rundinfo ersätts av tavlan. Resultattavlan ligger kvar men krymps till 24 px per rad.

```
├────────────────────────────────────────────┤
│ STEGE · omgång 2 · 3 pilar i stegen        │ 20
│ Stegen nu 39 p · denna omgång +10 p        │ 20
│ [ St T6 ] [ St S4 ] [  ·  ]                │ 32  omgångens pilplatser
│                                            │
│                 20                         │
│           5  ░░░░░  1                      │
│       12  ░░ ▓▓▓▓▓ ░░  18                  │  ▓ = i stegen (grön, ✓)
│     9   ░░  ▓▓▓▓▓▓▓  ░░  4                 │  ░ = möjlig förlängning
│    14  ░░  ▓▓  (  )  ▓▓   13               │      (streckad ram, "+")
│    11  ░░   ▓▓ BULL ▓▓    6                │  ■ = träffad i denna omgång
│     8   ░░  ▓▓▓▓▓▓▓  ░░  10                │      (röd fyllnad + ordningsnr)
│      16  ░░ ▓▓▓▓▓ ░░  15                   │  övriga = neutrala, dämpade
│          7  ░░░░░  2                       │
│            19   3  17                      │  diameter 360 px
│                                            │
│ Möjlig: ja  ✓                              │ 20  live-status i text
├────────────────────────────────────────────┤
│ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │
│ │   MISS   │ │ ✕ AVBRYT │ │   ↶ ÅNGRA    │ │ 64  Stege-knappen ersätts av
│ └──────────┘ └──────────┘ └──────────────┘ │     AVBRYT
└────────────────────────────────────────────┘
```

Höjden blir 48 + 20 + 8 × 24 (rader och rubrik) + 72 + 380 + 20 + 64 + mellanrum ≈ 830 px. Det ryms precis med 8 spelare. Om utrymmet inte räcker, när `100dvh` är under 860 px och spelarna fler än 5, visar resultattavlan **bara den aktiva spelaren och ledaren** under stegeläget. Raden "+6 spelare" går att trycka på för att visa alla.

#### SVG-tavlan, specifikation

- `viewBox="-200 -200 400 400"`, skalas till `min(100vw - 16px, 380px)`.
- Sektorordning medurs från toppen: `20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5`. Sektor `i` har mittvinkeln `-90° + i·18°` och sträcker sig ±9° från den. 20 sitter alltså centrerad överst.
- Varje sektor är en egen `<path>`, en ringsektor från r = 52 till r = 196, med en `<text>`-etikett vid r = 160 i 22 px och vikt 800. Hela sektorn är träffytan. Vid r = 100 är bågen cirka 31 px bred, och sektorns totala yta är mer än 48 × 48 px.
- Bull är en cirkel med r = 48, alltså 96 px i diameter, med etiketten "BULL".
- Varje sektor är `role="button"` och har en `aria-label` som "18, i stegen, trippel" eller "18, möjlig". Tangentbordsfokus ska fungera.
- Sektorgränser ritas med `--board-line` i 2 px.

| Sektorstatus | Fyllnad | Kant / markör | Etikett |
|---|---|---|---|
| Neutral | `--board-a` / `--board-b` växelvis | – | `--c-text-muted`, ingen opacitet: 5,7:1 på pub `--board-b`, 6,4 och 5,5 på ljusa `--board-a` och `--board-b` |
| Möjlig förlängning | som neutral | streckad 3 px `--c-target` + "+" vid etiketten | full opacitet |
| I stegen | `--c-green` | ✓ vid etiketten, kant i `--c-green-bright` | `--c-on-fill` |
| Träffad i denna omgång | `--c-red` | omgångens ordningsnummer, liten siffra 1–3 | `--c-on-fill` |
| Bull, omgång 1–6 | neutral, inaktiv | – | "BULL" + "omg. 7", muted |
| Bull, omgång 7 | neutral | streckad `--c-target` | "BULL" |

**Stegens sektioner ska synas tydligt**:
- Sektorerna i stegen fylls helt med grönt och får en kant på 3 px i `--c-green-bright`.
- Utanför tavlans ytterkant ritas en sammanhängande båge vid r = 198–206 i `--c-green-bright`, som täcker stegens hela utsträckning. Bågen visar stegen som en enhet och syns även i ögonvrån.
- Bågens två ändar får en liten pil (▸), som visar att stegen kan förlängas åt båda hållen.

- "Möjlig förlängning" räknas om efter varje pil. En sektor markeras om den kan ingå i någon giltig fortsättning av omgången.
  - Vid omgång 1 och första pilen är alla sektorer möjliga. Därefter gäller sektorer inom 2 steg från redan inmatade pilar.
  - Vid förlängning är möjliga sektorer de som ligger inom (3 − antal inmatade i omgången) steg från bågens båda ändar.
- **Ett tryck på en sektor öppnar samma S/D/T-ark som vid vanlig inmatning** (3.5). Arket täcker tavlans nedre del ovanför nedre raden, och tavlans övre halva syns fortfarande. Rubriken är "Stegpil 2 av 3: 18". Knapparna visar "S", "D" och "T" med pilens poäng på underraden, eftersom multiplikatorn räknas både i stegens poäng och i MPR (ändrat 2026-11-29). Arket har en fast hjälprad: "Räknas i stegen om omgången lyckas". En stegpil kräver alltså två tryck, precis som en vanlig pil.
- **Bull i mitten.** Ett tryck på bull öppnar ett ark med två knappar, **[ Bull ]** och **[ Bullseye ]**, i samma storlek som S/D/T-knapparna. Underraderna är "yttre (25)" respektive "inre (50)".
  - **Bull får bara väljas i omgång 7.** I omgång 1–6 är bullytan visuellt inaktiv: neutral fyllnad, etiketten "BULL" och underraden "omg. 7". Ett tryck visar hjälptexten "Bull räknas bara i 7:e omgången. Tryck MISS om pilen hamnade där." och registrerar ingenting. Pilen matas in med MISS.
  - I omgång 7 är bull aktiv med en streckad ram i `--c-target` och kan väljas.
- Ett tryck på en sektor som inte är möjlig registreras ändå, efter S/D/T, eftersom pilen ju träffade där. Live-statusen visar då "Möjlig: nej – stegen bryts" i `--c-danger-text` med en ✗-ikon.
- **S/D/T-indikator.** Varje sektor som har en registrerad stegpil, från denna eller tidigare omgångar, får en liten bricka med bokstaven S, D eller T vid r = 120. Brickan är en cirkel med r = 11 och fyllningen `--c-surface` med en kant i `--c-text` på 1,5 px och bokstaven i `--c-text`, 13 px med vikt 800. Den ser likadan ut i båda temana och har full kontrast oavsett sektorns färg. Bull visar "B" eller "BE" på samma sätt. Pilplatserna visar samma information, till exempel "St T6" eller "St Bullseye".

#### Efter tre stegpilar

1. **Lyckad omgång** (tre grannar i omgång 1, eller en giltig förlängning) spelar effekt 4.2 och öppnar Stanna/Fortsätt-arket.

```
├────────────────────────────────────────────┤
│ ✓ Stegen håller! 6 pilar                   │
│ ┌────────────────────────────────────────┐ │
│ │        STANNA  (62 p)                  │ │ 72  primär (grön)
│ └────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────┐ │
│ │  FORTSÄTT  (+3 pilar, riskerar 62 p)   │ │ 72  sekundär, kant i target
│ │                                        │ │
│ └────────────────────────────────────────┘ │
│ Missar du en pil blir stegen 0 p.          │ 20  muted
│ [ ‹ Ändra pilar ]                          │ 48
├────────────────────────────────────────────┤
```

   **Ändrat 2026-11-29:** stegens poäng är summan av pilarnas värde inklusive S/D/T. Bull ger 25 och bullseye 50. Se regler.md 3.7.
   - "Stanna (X p)" visar summan av de lyckade omgångarnas pilar.
   - "Fortsätt (+3 pilar, riskerar X p)": nästa värde går inte att förutse, och misslyckas omgången blir stegen 0.
   - I appen ligger Stanna och Fortsätt bredvid varandra i en rad under tavlan, så att tavlan behåller sin storlek (QA B8).
   - Efter omgång 7 (21 pilar) visas bara "Klart! X p" och arket stängs automatiskt. Turen går då vidare.
   - Stanna sparar stegen och ger nästa spelare turen, med en toast och Ångra.
   - Fortsätt nollställer omgångens pilplatser, så att tavlan visar en ny omgång. Det räknas inte som ny runda i spelet.

2. **Misslyckad förlängning**, i omgång 2 eller senare, spelar effekt 4.3. Stegen blir 0 p och fältet förbrukas. En toast visar "Stegen bröts – 0 p   [↶ Ångra]", och turen går vidare.

3. **Ingen stege i omgång 1**, alltså tre pilar som inte är grannar. Då gäller de vanliga reglerna. Om pilarna träffade lediga siffror måste en av dem väljas. Alla pilar har S/D/T, så poängen är känd. Stegens lås släpps automatiskt, och därefter visas Fältval (3.7) eller Strykning (3.8) som vanligt.

#### Avbryt

- **Under omgång 1**: Avbryt går tillbaka till vanlig inmatning utan någon fråga. Pilar som redan är inmatade behålls som vanliga pilar, eftersom de har S/D/T, och de syns i pilplatserna. Avbryt kan alltså inte orsaka dataförlust.
- **Mellan omgångar**, när Fortsätt är valt men ingen ny pil är kastad: Avbryt går tillbaka till Stanna/Fortsätt-arket. Man kan alltså fortfarande stanna.
- **Mitt i en förlängningsomgång**: Avbryt är inaktiv och visar etiketten "Avbryt (kastat)", eftersom pilarna redan är kastade. Felinmatningar rättas med Ångra eller genom att trycka på en pilplats.

#### Stegens status i spelvyn
- I fältremsan och protokollet räknas Stege som fält nummer 21, "St". Fältet visas som ledigt, "St ✓ 62" när det är använt eller "St ✗" när det är struket.
- **MPR för stegpilar** räknas med den registrerade multiplikatoren: S ger 1 markering, D ger 2 och T ger 3. Detta är beslutat. Bull och Bullseye: se F1. Multiplikatorn ingår också i stegens poäng (ändrat 2026-11-29).
- **Träff% för stegpilar**: en pil som ingår i en giltig stege räknas som träff. Vid en misslyckad förlängning räknas omgångens pilar som missar. Se F1.

---

## 4. Effekter

### 4.0 Allmänt

- Det finns tre separata inställningar: **Ljud**, **Effekter** (animationer) och **Vibration**. Alla tre är på från början.
- `prefers-reduced-motion: reduce` **går före** Effekter=På. Då visas ingen rörelse (ingen skalning, skakning eller förflyttning), men den statiska återkopplingen ligger kvar: brickor, texter, ramar och en kort opacitetsövergång på högst 150 ms. Ljud och vibration påverkas inte av inställningen för rörelse.
- Effekterna får aldrig blockera inmatningen. Overlays har `pointer-events: none`, och ingen effekt varar längre än 1,5 s, utom vinsteffekten som varar 2,5 s.
- Alla händelser annonseras dessutom i en `aria-live="polite"`-region som skärmläsare läser upp, till exempel "Shanghai! 50 bonuspoäng".
- **Turbyte**, som inte är en egen effekt: den nya aktiva raden tonas in från `--c-surface` till `--c-surface-2` på 240 ms. Ingen ljudsignal.
- **Knapptryck**: vibrationen `navigator.vibrate(10)` per registrerad pil. Det är den enda vibrationen för vanliga tryck. Inget ljud.

### 4.1 Shanghai (+50)

- **Visuellt**: en guldbricka med texten "SHANGHAI +50" i `--fs-3xl`, med vikt 900 och `--c-on-gold`.
  - Brickan visas centrerad över resultattavlan och skalas från 0,6 till 1 med `--ease-pop` på 300 ms. Den ligger kvar i 900 ms och tonas sedan ut på 300 ms.
  - Spelarens poäng i tavlan blinkar till med guld bakgrund en gång under 600 ms.
  - Vid reduced motion visas brickan direkt i 1,2 s utan skalning.
- **Ljud**: tre stigande toner som motsvarar S, D och T, följda av ett ackord.
  - Tonerna är triangelvågor på 523, 659 och 784 Hz, 90 ms vardera med 20 ms mellanrum.
  - Ackordet består av samma tre toner samtidigt i 400 ms.
  - Toppvolym 0,25.
- **Vibration**: `[40, 40, 40, 40, 120]`.

### 4.2 Lyckad stegeomgång

- **Visuellt**: sektorerna i stegen fylls i grönt en efter en längs bågen, med 40 ms mellan varje och 120 ms per sektor. Därefter visas brickan "✓ Stegen håller!" i Stanna-arket. Vid reduced motion fylls alla sektorer samtidigt.
- **Ljud**: ett stigande arpeggio med triangelvåg, där antalet toner är lika med omgångens nummer, högst 7. Tonerna går uppåt i durskala från 392 Hz (G4), 70 ms per ton. Toppvolym 0,2.
- **Vibration**: `[30, 30, 30]`.
- När spelaren väljer **Stanna** spelas en kort bekräftelse, en sinuston på 880 Hz i 120 ms, och poängen läggs till i tavlan.

### 4.3 Misslyckad stege

- **Visuellt**: tavlan skakar i sidled, ±6 px, tre gånger på 300 ms. Sektorerna i stegen byter till neutral färg med en ✗-markering, och texten "Stegen bröts – 0 p" visas i `--c-danger-text`. Vid reduced motion skakar tavlan inte, men texten och ✗ visas och tavlan får en danger-ram på 3 px.
- **Ljud**: en fallande glidning i sågtandsvåg från 300 Hz till 110 Hz på 450 ms, med ett lågpassfilter på 1200 Hz. Toppvolym 0,15.
- **Vibration**: `[200]`.

### 4.4 Ny ledare

Effekten spelas när ledaren byts efter ett fältval, men inte vid första rundan och inte när ledningen bara delas.
- **Visuellt**: kronikonen skalas in från 0 till 1 med `--ease-pop` på 300 ms. Raden får en ram i `--c-gold` (pub) eller `--c-target` (ljust) som pulserar en gång på 600 ms. Vid reduced motion visas kronan direkt.
- **Ljud**: två sinustoner, 660 Hz och sedan 880 Hz, 100 ms vardera. Toppvolym 0,15.
- **Vibration**: `[50]`.

### 4.5 Vinst

- **Visuellt**: matchslutvyn med vinnarens namn och poäng.
  - En "pilregn"-effekt: 24 absolut positionerade `<span>`-element i spelarnas färger och i guld, formade som 6 × 14 px rektanglar med `--r-sm`. De faller och roterar med `@keyframes` under 2,5 s, med slumpad `animation-delay` (0–600 ms) och slumpad x-position. Elementen tas bort när effekten är klar.
  - Kronan studsar in.
  - Vid reduced motion visas inget pilregn, bara krona och rubrik.
- **Ljud**: en fanfar i triangelvåg, C5–E5–G5 (523, 659, 784 Hz) på 140 ms vardera och sedan C6 (1047 Hz) i 600 ms med lätt vibrato (LFO 6 Hz, ±8 Hz). Toppvolym 0,25.
- **Vibration**: `[100, 50, 100, 50, 300]`.

### 4.6 Implementering av ljud (Web Audio)

```ts
// en delad AudioContext, skapas lazy
let ctx: AudioContext | null = null;
export function unlockAudio() {           // anropas vid första pointerdown i appen
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}
function tone(freq: number, start: number, dur: number,
              type: OscillatorType = 'triangle', peak = 0.2) {
  if (!ctx || !settings.sound) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);       // attack 5 ms
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);       // exponentiell avklingning
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
```

- Lyssnaren för `unlockAudio` registreras med `{ once: true }` på `document`. Mobilernas autoplay-regler kräver att ljud startas från en användarhandling.
- Glidningar byggs med `frequency.exponentialRampToValueAtTime`.
- Vibrationen anropas via `if (settings.vibration && 'vibrate' in navigator) navigator.vibrate(pattern)`.
- Alla effekter körs från en enda funktion, `playEffect(name)`, som läser de tre inställningarna och `matchMedia('(prefers-reduced-motion: reduce)')`.

---

## 5. Tillgänglighet och ergonomi

### 5.1 Träffytor och tumzon

- Inget tryckbart element är mindre än 48 × 48 px. Avståndet mellan tryckbara element är minst 6 px.
- I spelvyn har sifferknapparna 74 × 64 px eller mer, nedre raden 64 px och S/D/T-knapparna 120 × 160 px.
- **Tumzon**: allt som används varje pil (siffror, S/D/T, Miss, Ångra, Stege, Fältval, Stanna/Fortsätt) ligger i skärmens nedre 520 px. Uppe i hörnen ligger bara meny och protokoll, som används sällan.
- Ångra ligger alltid på samma plats. Placeringen till höger eller vänster väljs i inställningarna.
- Att lyfta tummen är det som utlöser en knapp (`click`, inte `pointerdown`). Drar man fingret utanför knappen avbryts trycket. Det skyddar mot feltryck med blöta eller ostadiga fingrar.
- Dubbeltryck-zoom är avstängd med `touch-action: manipulation`. Pinch-zoom tillåts i vyerna Statistik och Protokoll.

### 5.2 Ingen information enbart med färg

| Information | Färg | Dessutom |
|---|---|---|
| Aktiv spelare | ram, bakgrund | ▶, fet text, `aria-current` |
| Ledare | – | krona-ikon, `aria-label="ledare"` |
| Upptaget fält | dämpad bakgrund | ✓, snedränder, poängtext, genomstrykning i remsan |
| Struket fält | – | ✗ och "0" |
| Föreslaget mål | target-ram | etiketten "MÅL" och texten "Mål: 7" |
| Stege låst | röd fyllnad | låsikon, texten "LÅST", intryckt utseende, `aria-pressed` |
| Stegsektor i stegen | grön | ✓ |
| Möjlig förlängning | – | streckad ram och "+" |
| Pil i omgången | röd | ordningsnummer |
| Shanghai | guld | texten "SHANGHAI +50" |
| Spelare i diagram | linjefärg | markörform och namnetikett |
| Fel | röd text | "!"-ikon och förklarande text |

### 5.3 Övrigt

- **Kontrast**: se 1.5. Alla par uppfyller AA, och textpar ligger på 4,8:1 eller högre.
- **Rörelse**: se 4.0. Inga parallax-effekter och inga animationer som loopar, utom markören i nästa pilplats, som slutar blinka vid reduced motion.
- **Skärmläsare** (TalkBack): knapparna har läsbara etiketter.
  - En sifferknapp läses som "20, upptagen, 60 poäng".
  - S/D/T-knappar läses som "Trippel 20, 60 poäng".
  - Pilplatser läses som "Pil 1: trippel 20".
  - Fokus flyttas till arkets rubrik när ett bottenark öppnas och tillbaka när det stängs.
- **Textstorlek**: layouten ska tåla systemets teckenförstoring upp till 130 % utan att resultattavlan behöver scrollas med 4 spelare. Vid 8 spelare och stor text får tavlan scrolla och visar då i första hand den aktiva raden.
- **Språk**: `lang="sv"`.
- **Robusthet**: varje pil sparas direkt i IndexedDB. Om appen dödas mitt i en runda kommer man tillbaka till exakt samma pil.

---

## 6. Komponentlista (för frontend)

| Komponent | Viktiga props/tillstånd |
|---|---|
| `ScoreBoard` | players, activeId, leaderIds, compact (rader 24 px i stegeläge) |
| `RoundInfo` | target, darts[3], editingIndex, fieldStatus[21] |
| `NumberGrid` | fieldStatus, target, onNumber |
| `SdtSheet` | number, isTaken, onPick, onClose |
| `BottomBar` | mode (`normal`, `stege`), undoLabel, stegeState (`free`, `locked`, `used`, `struck`), handedness |
| `FieldChoiceSheet` | options[{field, points, shanghai}], onChoose, onEditDarts |
| `StrikeSheet` | freeFields, suggested, onStrike |
| `LadderBoard` (SVG) | ladder[], roundDarts[], candidates[], round(1–7), onSector, onBull |
| `StayContinueSheet` | dartsInLadder, stayValue, nextValue, onStay, onContinue |
| `SdtSheet` (stegeläge) | samma komponent som ovan, `variant="ladder"`: visar MPR i stället för poäng |
| `BullSheet` | Bull / Bullseye, aktiv bara i omgång 7 |
| `Toast` | text, onUndo, 2,5 s |
| `EffectLayer` | aktuell effekt, respekterar inställningar och reduced motion |

---

## 7. Öppna frågor (till speldesigner/projektledare)

- **F1. MPR för Bull/Bullseye och träff% för stegpilar.** Det är beslutat att S/D/T ger 1/2/3 markeringar i MPR. Antaganden för resten:
  - Bull ger 1 markering och Bullseye 2.
  - En pil i en giltig stege räknas som träff.
  - Vid en misslyckad förlängning räknas omgångens pilar som missar, medan pilarna från tidigare omgångar fortfarande räknas som träffar.
- **F2. Får Stege strykas?** Antagande: ja. Stege är ett fält bland de 21 och får strykas som alla andra, men föreslås aldrig.
- **F3. Bull i omgång 1–6 i stegeläget.** Pilen matas in med MISS och bryter då stegen. Antagande: det stämmer med reglerna, eftersom bull räknas som miss.
- **F4. Bull i omgång 7.** Antagande: Bull och Bullseye ger samma poäng i stegen. Bull räknas bara om omgångens två andra pilar fullbordar alla 20 siffror, enligt krav.md. Spellogiken avgör detta. Designen visar "Möjlig: nej" om villkoret inte längre kan uppfyllas.
