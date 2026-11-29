# Krav och beslut – Shanghai-Yatzy dart

Status: utkast, runda 3 av frågor besvarad (2026-11-29). Appens namn: **Shanghai 21**.

## Spelregler (beslutade)
- Fält: 1–20 samt Stege. Inget Yatzy-protokoll, ingen bonus för övre del.
- Varje runda: 3 pilar. Spelaren väljer fritt vilket ledigt fält rundan ska räknas på.
- Poäng per pil: siffran × 1/2/3 (singel/dubbel/trippel). Bull/bullseye ingår inte (räknas som miss).
- Poäng för ett siffrefält = summan av de pilar i rundan som träffade den siffran (t.ex. 20 + T20 + 5 valt på 20 = 80; femman räknas inte).
- Om pilar träffat lediga fält måste ett av de träffade fälten väljas. Stryka (0 poäng) är tillåtet endast om alla pilar träffat redan upptagna fält eller missat.
- Appen föreslår lägsta lediga siffra som mål för rundan. Det finns en Miss-knapp (gäller även bull).
- Shanghai (S+D+T i samma siffra under en runda): +50 bonus, ingen direktvinst.
- Stege: tre pilar som är grannar på tavlan (t.ex. 20-1-18). S/D/T spelar ingen roll.
  - 10 poäng per träff. Efter var tredje pil väljer man att stanna eller kasta 3 pilar till. Alla 3 måste förlänga stegen, annars blir stegen 0 (fältet förbrukas).
  - För varje ny omgång ökar värdet med 1 poäng, och ALLA träffar får den senaste omgångens värde: poäng = antal pilar × (10 + antal omgångar − 1). 3 pilar = 30, 6 = 66, 9 = 108, ..., 21 = 336.
  - Max 21 pilar: alla 20 siffror + bull. Bull räknas bara i den 7:e omgången, och bara om omgångens två andra pilar fullbordar alla 20 siffror (bull behöver inte kastas sist).
  - De tre första pilarna får kastas i valfri ordning men måste tillsammans bilda tre grannar. Stegen får förlängas åt båda hållen. Efter varje förlängningsomgång måste den gamla stegen plus de 3 nya sektionerna bilda en sammanhängande båge på tavlan, utan dubbletter, i valfri kastordning. Exempel: 20-1-18 + (6, 4, 13) är giltigt. Tavlans ordning: 20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5 (5 och 20 är grannar).
  - Stege får väljas även om pilarna också träffade lediga siffror, så länge de tre första pilarna bildar en stege. Spelaren väljer fritt mellan stege och träffad siffra.
  - När stege väljs byts inmatningen till en visuell darttavla som visar vilka sektioner som redan ingår i stegen.
  - Stege-pilar räknas i träffstatistiken och i MPR med S=1, D=2, T=3 (påverkar inte stegens poäng). MPR = markeringar per 3 pilar.
- Oavgjort: delad vinst.

## Funktionalitet (beslutad)
- 1–8 spelare. Upp till 8 sparade spelarprofiler (namn, ingen inloggning).
- Före match: välja deltagare och ändra startordning genom att dra.
- En gemensam enhet för inmatning.
- Inmatning: 20 sifferknappar. Tryck på en siffra ger tre knappar (S/D/T). Miss-knapp.
- Stege-knapp: ett klick låser den i nedtryckt läge och byter inmatningen till en darttavla. Man trycker på en sektion och väljer sedan S/D/T (bara för MPR). Bull ger valen Bull/Bullseye.
- Efter 3 pilar går turen vidare automatiskt om bara ett fält är möjligt, annars väljer man fält. Knappar för att gå tillbaka och rätta.
- Ångra i flera steg. Pågående match sparas och kan återupptas.
- Under match visas alla spelares namn, poäng, snitt, MPR och träffprocent ovanför inmatningsdelen.
- MPR = markeringar (S=1, D=2, T=3) på det fält rundan räknades på. Träffprocent = andel pilar som träffade det valda fältet.
- Statistik: matcher, vinster, snittpoäng, bästa match, träffprocent per siffra och totalt, antal Shanghai, utveckling över tid, inbördes möten, MPR. Topplista.
- Inställningssida är ok.

## Plattform och utseende (beslutat)
- Endast mobil: Samsung Galaxy S25 (Android).
- PWA på GitHub Pages (repo `shanghai21`, Vite base `/shanghai21/`) som fungerar offline. All data lagras lokalt i telefonen (IndexedDB), ingen server. Export/import av data som JSON-backup.
- Stack: React + TypeScript + Vite, spellogiken som en ren och testad modul.
- Svenska.
- Två teman: mörk pubkänsla och ljust minimalistiskt, går att växla.
- Enkla effekter (t.ex. vid Shanghai, stege och vinst), ljud går att stänga av.

## Öppna frågor
Inga öppna frågor om grundreglerna. Nya frågor läggs in här.
