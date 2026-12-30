# Multiplayer în aceeași cameră

Stare: **plan, nimic implementat**. Scris la 31 decembrie 2026.

## Pe scurt

- **Fiecare joacă de pe telefonul lui:** intră în joc cu un cod și telefonul îi face poza.
- **Cu televizor:** TV-ul este scena (prezentatorul, povestea, pozele, juriul, clasamentul și sunetul), iar telefonul rămâne cameră.
- **Fără televizor:** scena apare pe fiecare telefon, la toți în același timp. Nu e nevoie de niciun alt aparat.
- **TV-ul este opțional** și se poate adăuga sau scoate oricând, chiar în timpul jocului. Regulile și serverul sunt aceleași.
- **Toți fac aceeași grimasă în același timp.** Nu mai așteaptă nimeni la rând.
- **2–6 jucători.** Jocul actual, pe un singur ecran, rămâne neschimbat.
- **Același server și același Gemini.** O poză înseamnă o evaluare, ca acum.

## 1. Cum se joacă

### Cu televizor

| Moment | Pe TV | Pe telefon | Durată |
|---|---|---|---|
| Intrare | codul camerei, codul QR și jucătorii care au intrat | poreclă, avatar, permisiunea pentru cameră | cât e nevoie |
| Povestea | prezentatorul o citește, cu imaginea ei | textul scurt și „Pregătește-te!” | 5–8 s |
| Numărătoarea | 3, 2, 1, mare | imaginea camerei pe tot ecranul și aceleași cifre | 3 s |
| Notarea | toba; apar pe rând cei care au trimis poza | „Poza ta e la juriu!” | 3–10 s |
| Rezultatele | fiecare poză pe scenă, cu notele juriului | nota proprie, după ce a apărut pe TV | 4–5 s de jucător |
| Clasamentul rundei | locurile, cu urcări și coborâri | locul propriu | 4 s |
| Final | podiumul și galeria tuturor | pozele proprii, cu „Salvează” și „Trimite” | cât e nevoie |

### Fără televizor

| Moment | Pe fiecare telefon |
|---|---|
| Intrare | la cel care creează camera: codul, codul QR și jucătorii intrați; la ceilalți: porecla, avatarul și permisiunea pentru cameră |
| Povestea | prezentatorul, imaginea și textul, ca în jocul actual |
| Numărătoarea | camera pe tot ecranul, cu 3, 2, 1 |
| Notarea | „Poza ta e la juriu!” și cine a trimis deja poza |
| Rezultatele | pozele tuturor, pe rând, cu notele juriului; aceeași poză la toți, în același moment |
| Clasamentul | locurile, cu rândul propriu evidențiat |
| Final | podiumul și galeria tuturor; „Salvează” și „Trimite” pentru pozele proprii |

- **Sunetul vine de la un singur telefon**, cel al șefului. Dacă ar vorbi toate, s-ar auzi ca un ecou. Fiecare își poate porni sau opri sunetul dintr-un buton.
- **Durata rundei este aceeași** ca în varianta cu televizor.
- **Ce se pierde:** momentul în care toți se uită la același ecran mare. Pozele și notele se văd mai mic, dar fiecare le are în mână.

### Reguli comune

O rundă cu 4 jucători durează cam 45 de secunde, iar cu 6 cam un minut. Sunt estimări, nu măsurători.

- **Cine conduce:** primul intrat este „șeful”. Pe telefonul lui apar „Începe”, „Runda următoare” și „Oprește jocul”. Dacă pleacă, rolul trece la următorul.
- **Ordinea rezultatelor:** de la nota cea mai mică la cea mai mare, ca să crească suspansul. Alternativă: ordine la întâmplare, ca să nu fie mereu același copil primul.
- **Fără palma ridicată:** numărătoarea pornește pentru toți odată. Telefonul nu mai încarcă detecția mâinii, deci pornește mai repede și consumă mai puțin.

## 2. Ce punem pe TV, dacă îl folosim

Pagina TV-ului este o pagină web obișnuită, `/tv`. Contează doar ce aparat o deschide.

| Variantă | Verdict |
|---|---|
| **Laptop legat prin HDMI** | **Recomandat pentru început.** Browser cunoscut și sunet fără întârziere. |
| Laptop care proiectează fila de Chrome pe TV | Bun, dar sunetul și imaginea pot întârzia. |
| Un telefon sau o tabletă în plus, cu ecranul proiectat | Bun. Aparatul acela arată doar scena și nu joacă. |
| Telefonul unui jucător, proiectat | **Nu merge aici:** pe TV s-ar vedea camera lui, nu scena. Rămâne bun pentru jocul actual. |
| Browserul din TV | De încercat. Unele sunt vechi și s-ar putea să nu afișeze corect pagina. |

Numărătoarea de pe TV poate întârzia la proiectare, așa că fiecare telefon își arată propriile cifre și face poza după ele.

## 3. Intrarea în joc

1. Cineva apasă „Creează camera”, pe telefonul lui sau pe TV, la adresa `/tv`. Apăsarea este necesară și pentru sunet: browserul nu îl pornește singur.
2. Pe acel ecran apar un cod de 4 litere, de exemplu **KRTM**, și un cod QR.
3. Jucătorii scanează codul QR și intră din browser, **fără să instaleze nimic**, inclusiv de pe iPhone. În aplicația Android scriu codul.
4. Dacă a creat camera un telefon, TV-ul se poate adăuga mai târziu: se deschide `/tv` și se scrie codul. Telefoanele trec singure pe rolul de cameră, iar sunetul se mută pe TV. Dacă TV-ul dispare mai mult de 10 secunde, scena revine pe telefoane.

**Codul de familie** se cere numai pe aparatul care creează camera. Codul camerei le dă celorlalți dreptul să trimită poze, dar numai în acea cameră și cât timp ea există.

## 4. Cum funcționează tehnic

```text
telefon 1 ─┐  poza                          ┌─►  Gemini
telefon 2 ─┼────────►  serverul (camera)  ──┤
telefon 3 ─┘               ▲                └─►  juriul
                           │  „ce s-a schimbat?”, o dată pe secundă
                 telefoane și TV (dacă există)
```

### Serverul conduce jocul

Acum regulile rulează în browser, în `gameEngine.js`. Cu mai multe aparate este nevoie de un singur arbitru, deci starea camerei stă pe server. `GameEngine` rămâne pentru jocul pe un ecran, iar camera primește propriul motor, `roomEngine.js`.

Stările: `LOBBY → STORY → COUNTDOWN → UPLOAD → SCORING → REVEAL → STANDINGS`, apoi o rundă nouă sau `FINAL`.

### Sincronizarea: întrebări dese, nu conexiune permanentă

Fiecare aparat întreabă serverul o dată pe secundă dacă s-a schimbat ceva.

- Merge în orice browser, trece prin orice rețea și își revine singur după o întrerupere.
- Poate trimite cheia într-un antet, ceea ce conexiunea simplă din browser (`EventSource`) nu permite.
- Ține serverul Render treaz: planul gratuit îl oprește după 15 minute fără trafic primit.
- Nu adaugă nicio bibliotecă.

**Întârzierea de o secundă nu strică numărătoarea.** Serverul nu spune „acum”, ci „la ora 20:15:07,300”. Fiecare aparat își calculează diferența față de ceasul serverului și pornește singur la momentul stabilit. Ora se anunță cu cel puțin 2 secunde înainte.

WebSocket ar fi util numai dacă am vrea reacții instantanee, de exemplu aplauze trimise de pe telefon. Se poate adăuga mai târziu, fără să schimbăm regulile.

### O singură scenă, două locuri

Scena se scrie o singură dată, ca o componentă care primește starea camerei și o desenează. O folosesc și `/tv`, și telefonul. Serverul spune doar dacă există un TV conectat; după asta, telefonul alege între scena completă și ecranul simplu de cameră.

Pentru rezultate se folosește tot ora comună: serverul anunță când apare fiecare poză, deci telefoanele o arată aproape simultan. Pozele se descarcă înainte de prezentare, ca să nu apară la unii mai târziu.

### Cereri noi

| Cerere | Cine | Ce face |
|---|---|---|
| `POST /api/rooms` | telefon sau TV | creează camera; cere codul de familie |
| `POST /api/rooms/:code/players` | telefon | intră cu poreclă și avatar; primește o cheie personală |
| `POST /api/rooms/:code/screens` | TV | se conectează ca scenă la o cameră existentă |
| `GET /api/rooms/:code?since=N` | toți | starea nouă sau „nimic nou” |
| `POST /api/rooms/:code/actions` | șeful sau TV-ul | începe, runda următoare, oprește |
| `POST /api/rooms/:code/photos` | telefon | trimite poza rundei, o singură dată |
| `GET /api/rooms/:code/photos/:id` | cei din cameră | descarcă o poză |

Cheia personală se păstrează pe telefon. Dacă pagina se reîncarcă, jucătorul revine pe locul lui, cu punctele lui.

### Pozele

- Telefonul trimite poza, iar serverul o micșorează la 800 de pixeli, ca acum.
- Pozele stau **numai în memoria serverului**, niciodată pe disc. Se șterg la închiderea camerei sau după 30 de minute fără activitate.
- Le văd doar aparatele din cameră.
- Telefonul își păstrează propriile poze la calitatea originală, pentru salvarea cu ramă polaroid.
- 6 jucători și 10 runde înseamnă aproximativ 60 de poze, sub 15 MB. Planul gratuit Render are 512 MB de memorie.

### Costuri și limite

- 4 jucători × 5 runde = 20 de evaluări. Limita actuală este de 300 pe zi în total.
- Limita de 15 poze pe minut de la aceeași adresă ar fi atinsă ușor de 6 telefoane pe același Wi-Fi. În cameră o înlocuim cu regula „o poză de jucător pe rundă”.
- Serverul trimite cel mult 3 poze simultan la Gemini, ca să nu lovim limitele contului. Limita exactă depinde de contul tău și trebuie verificată.
- Cel mult 3 camere deschise în același timp. După 10 coduri de cameră greșite, adresa este blocată 10 minute, ca la codul de familie.

## 5. Când ceva nu merge

| Situație | Ce se întâmplă |
|---|---|
| Un telefon pierde internetul | Jocul așteaptă poza cel mult 10 s, apoi continuă. Jucătorul revine la runda următoare. |
| Jucătorul primește un apel sau blochează telefonul | La fel. Pe scenă apare „Căpitanul Grimase s-a rătăcit”. |
| Poza nu are o față vizibilă | Poza apare pe scenă cu „Juriul te caută!” și 0 puncte. |
| Gemini nu răspunde | Serverul mai încearcă o dată. Dacă tot nu merge, runda nu se punctează pentru nimeni. |
| Pleacă telefonul care dă sunetul (fără TV) | Rolul de șef și sunetul trec la următorul jucător. |
| TV-ul se reîncarcă | Revine în aceeași cameră, în același moment. |
| Serverul repornește | Camera se pierde. Aparatele arată un mesaj clar, iar pozele proprii rămân pe telefoane până la închiderea paginii. |
| Se face un deploy în timpul jocului | La fel ca la repornire: nu trimitem cod nou pe Render cât se joacă. |

## 6. Ce refolosim și ce e nou

**Refolosim:** evaluarea și juriul de pe server, prezentatorul și fundalurile, povestirile înregistrate, ecranul juriului, rama polaroid, salvarea și trimiterea pozelor.

**Nou:**

```text
server/services/roomEngine.js    regulile și stările camerei
server/services/rooms.js         camerele deschise, cheile, ștergerea
server/routes/roomRoute.js       cererile de mai sus
public/js/stage.js               scena, comună pentru telefon și TV
public/tv.html + js/tv.js        pagina de TV, care doar afișează scena
public/js/roomClient.js          întrebările periodice și ceasul comun
public/js/phoneCamera.js         ecranul telefonului
scripts/simulatePhones.js        telefoane simulate, pentru teste
```

- Partea care pornește camera se scoate din `WebcamInputAdapter.js`, ca să fie folosită de ambele moduri.
- Codul QR se desenează pe serverul nostru, cu o bibliotecă mică, fără un serviciu extern.
- Avem 4 avatare de jucători; pentru 6 mai trebuie desenate două.
- Aplicația Android are nevoie doar de o versiune nouă cu jocul actualizat, fără cod nativ nou. Vibrația la numărătoare ar cere o permisiune în plus.

## 7. Etape

Fiecare etapă se poate încerca înainte de următoarea, în modul simulat.

1. **Camera pe server**, cu telefoane simulate: intrare, runde, puncte, deconectări, ștergerea pozelor.
2. **Intrarea, numai cu telefoane:** creare, cod, QR, lista jucătorilor.
3. **O rundă întreagă, numai cu telefoane:** poveste, numărătoare comună, poze, juriu. Aici măsurăm cât de sincron se fac pozele.
4. **Finalul:** clasament, galerie, salvare pe fiecare telefon.
5. **Televizorul:** `/tv`, aspectul pentru ecran mare, trecerea între cele două variante.
6. **Situațiile din secțiunea 5**, încercate pe rând.
7. **Proba în familie**, pe Render cu Gemini real, cu cel puțin 3 telefoane.

Încep cu telefoanele pentru că varianta aceasta nu cere niciun aparat în plus, iar ecranele actuale sunt deja potrivite pentru telefon. După etapa 4 avem un joc complet; TV-ul se adaugă peste el.

**Cea mai mare necunoscută** este etapa 3: dacă 4–6 telefoane fac poza cu adevărat în același timp și cât durează notarea lor. Dacă notarea trece de 10 secunde, prezentatorul umple pauza sau arătăm rezultatele pe măsură ce sosesc.

### Cum testăm local

Camera telefonului cere o adresă sigură. În browserul telefonului folosim serverul https de pe PC (portul 3443), cu certificatul local instalat, iar în aplicația Android legătura prin cablul USB. Pe Render nu este nevoie de nimic special.

## 8. Decizii de luat

| Decizie | Recomandare |
|---|---|
| Câți jucători | 2–6; peste 6, prezentarea rezultatelor devine lungă |
| Ordinea rezultatelor | de la nota cea mai mică la cea mai mare |
| Bonus | un punct în plus pentru „grimasa rundei”, votată de pe telefoane; abia după ce jocul de bază merge |
| Sunetul fără TV | numai pe telefonul șefului, cu buton pe celelalte |
| De la distanță | nu este scopul acum, dar varianta fără televizor o face aproape posibilă: fiecare și-ar porni sunetul pe telefonul lui |

## Riscuri

Rămân cele din [ARHITECTURA-ANDROID.md](ARHITECTURA-ANDROID.md), secțiunea 2: termenii Gemini pentru aplicații folosite de minori și faptul că fotografiile ajung la Google. În plus, pozele trec acum și pe la celelalte aparate din cameră.

## Surse

- [Render: documentația completă](https://render.com/docs/llms-full.txt), pentru oprirea după 15 minute și memoria planului gratuit
- [Render: SSE și WebSocket](https://render.com/articles/sse-vs-websockets-llm-streaming) și [deploy fără întreruperi](https://render.com/articles/how-render-handles-zero-downtime-deploys), pentru conexiunile lungi care se întrerup la deploy
