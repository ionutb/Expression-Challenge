# Arhitectura aplicației Android

Stare: **aplicația de dezvoltare este construită**; stadiul fiecărei etape este în secțiunea 8. Comenzile și pașii pentru varianta familiei sunt în [mobile/README.md](mobile/README.md). Scris la 30 decembrie 2026, actualizat la 31 decembrie 2026.

## Pe scurt

- **Tehnologie:** Capacitor 9. Jocul web actual rulează într-o aplicație Android instalabilă, cu acces la funcții native.
- **Organizare:** același repository, cu tot ce ține de Android într-un folder separat, `mobile/`.
- **Build rapid:** în dezvoltare, aplicația de pe telefon încarcă jocul de pe PC. Pentru modificări de joc nu se face build Android, doar se reîncarcă pagina.
- **Build Android:** numai când se schimbă ceva nativ sau când pregătim o versiune de distribuit.
- **Distribuție:** APK instalat direct pe telefoanele familiei. Aplicația nu va fi publicată în Google Play.
- **Scorul:** aplicația trimite poza la același backend ca jocul web, care o evaluează cu Gemini (vezi secțiunea 2).

## 1. Ce tehnologie și de ce

| Variantă | Avantaje | Dezavantaje | Verdict |
|---|---|---|---|
| **Capacitor** | Păstrează aproape tot codul: ecrane, animații, camera, detecția mâinii. O singură interfață de întreținut. | Rulează într-un WebView, deci performanța depinde de telefon. | **Recomandat** |
| Kotlin + Jetpack Compose | Cel mai bun control asupra camerei și performanței. | Interfața și logica se rescriu. Orice schimbare se face apoi de două ori. | Doar dacă WebView-ul se dovedește prea lent |
| React Native / Flutter | O bază de cod pentru Android și iOS. | Tot o rescriere, iar jocul web rămâne separat sau se rescrie și el. | Nu |
| PWA / TWA | Cel mai puțin de lucru. | Depinde de browser și de site, cu mai puține funcții native. | Nu, dacă vrem o aplicație adevărată |

Capacitor nu înseamnă interfață scrisă în Kotlin: aplicația se instalează și are iconiță, permisiuni și module native, dar ecranele rămân HTML/CSS. Dacă o parte se dovedește lentă (de exemplu detecția mâinii), o putem muta într-un modul Kotlin fără să rescriem restul.

**Când reconsiderăm:** dacă, pe un telefon mai slab, camera cu detecția mâinii sacadează vizibil și după optimizări.

### Versiuni

| Componentă | Cerut de Capacitor 9 | Pe acest PC |
|---|---|---|
| Node | 24+ | 24.21 ✔ |
| Android Studio | 2026.1.4+ | 2026.2.3 ✔ |
| Android SDK | compile/target 37, minim 26 (Android 8) | platforma 37 ✔, în `E:\AndroidSDK` |
| Gradle / plugin Android | 9.8.2 / 9.4.1 | 9.8.2 / 9.4.1 ✔ |
| Java | cel din Android Studio | 25 în Android Studio, dar comanda `java` din PATH este versiunea 8 |

Scripturile din `mobile/scripts/` folosesc singure Java din Android Studio și SDK-ul din `E:\AndroidSDK`. Combinația merge cu Java 25.

## 2. Cine evaluează grimasa: același backend ca pe web

**Decis la 31 decembrie 2026:** aplicația Android folosește backendul jocului web. Trimite poza la `POST /api/evaluate`, în același format, și primește același răspuns.

```text
joc web ──────────┐
                  ├──►  /api/evaluate (serverul de pe Render)  ──►  Gemini
aplicația Android ┘
```

- Scorurile și feedbackul vin din același loc pe web și pe Android, iar o îmbunătățire făcută pe server ajunge la ambele fără APK nou.
- Cheia Gemini rămâne numai pe server.
- Aplicația are nevoie de internet pentru scor. Fără conexiune, păstrează poza și oferă „Încearcă din nou”.
- Dacă serverul de pe Render se oprește când nu e folosit, primul scor poate întârzia. Aplicația apelează `/api/config` la pornire, ca să îl trezească din timp.

### Obligatoriu pe server înainte de prima versiune

1. **Cod de familie** (făcut pe server și în jocul web): se introduce o singură dată în aplicație și se trimite la fiecare cerere. Nu se scrie în APK. Jocul web îl cere și el, altfel adresa publică rămâne deschisă.
2. **Limită de cereri** pe `/api/evaluate` (făcută): 15 pe minut de la aceeași adresă și 300 pe zi în total.
3. **Acces pentru originea aplicației** (făcut): `https://localhost`, inclusiv pentru antetul cu codul de familie, în `server/services/appOrigin.js`.

### Riscuri care rămân

- **Termenii Gemini API** (în vigoare din 23 martie 2026) interzic folosirea în aplicații destinate persoanelor sub 18 ani sau probabil accesate de ele. În ce am citit nu apare o excepție pentru uz privat.
- **Fotografiile pleacă de pe telefon:** pe varianta gratuită, Google poate folosi conținutul trimis pentru îmbunătățirea produselor, iar oameni îl pot vedea. Pe varianta plătită nu îl folosește pentru asta, dar îl păstrează o perioadă limitată.

### Evaluarea pe telefon

Prototipul cu MediaPipe rămâne pe web, pentru comparații cu Gemini (`/proba-grimase.html`). Nu este necesar pentru aplicația Android. Dacă scorurile lui ajung destul de bune, poate deveni variantă fără internet: evaluarea stă în spatele aceleiași funcții, `evaluateImage`, deci ecranele nu se schimbă.

Poreclele personalizate folosesc același backend pentru voce, la fel ca pe web.

Aceasta nu este consultanță juridică.

## 3. Structura proiectului

```text
Expression Challenge/
├── public/                  jocul: sursa unică pentru web și Android
├── server/                  API-ul și site-ul web
└── mobile/                  tot ce ține de Android
    ├── package.json         dependențele Capacitor, separate de cele web
    ├── capacitor.config.json
    ├── scripts/             pregătirea fișierelor și comenzile
    ├── www/                 generat, ignorat de git
    └── android/             proiectul Android, păstrat în git
```

`mobile/` are propriul `package.json`, ca instalarea și deploy-ul web să nu descarce nimic legat de Android.

`www/` se generează din `public/` și din fișierele MediaPipe. Nu se editează manual.

### Ce trebuie adaptat în joc

- **Adresa serverului:** `apiClient.js` și `playerNameAudioCache.js` folosesc acum căi de tip `/api/...`. În aplicație acestea ar căuta serverul pe telefon. Adresa se citește dintr-o configurație: goală pe web, completă în aplicație.
- **Serverul** trebuie să accepte cereri de la originea aplicației (`https://localhost`). Ruta pentru porecle respinge acum originile străine. Permiterea originii **nu** este autentificare: oricine o poate imita.
- **Codul de familie:** clientul îl trimite deja în antetul `X-Family-Code`; aplicația folosește același ecran (vezi secțiunea 2).
- **Camera:** permisiunea se declară în manifestul Android. Capacitor o cere utilizatorului când jocul pornește camera. Dacă este refuzată, afișăm un ecran care explică ce e de făcut.
- **Comportament de telefon:** butonul Înapoi, oprirea camerei și a muzicii când aplicația trece în fundal, ecran care nu se stinge în timpul rundei, spațiu pentru bara de sus și decupajul camerei.
- **Fonturi:** vin acum de la Google Fonts. Le includem în aplicație, ca textele să arate bine și cu internet slab.

Cheia Gemini nu se pune **niciodată** în aplicație: dintr-un APK poate fi extrasă.

## 4. Când facem build și la ce

| Ce s-a schimbat | Web | Android, în dezvoltare | Android, pentru utilizatori |
|---|---|---|---|
| `public/` (ecrane, texte, imagini, sunete) | deploy, fără build | reîncărcare, **fără build** | intră în următoarea versiune |
| `server/` | deploy | nimic | nimic, dacă API-ul rămâne compatibil |
| `mobile/android/`, configurația sau pluginurile Capacitor | nimic | **build** | versiune nouă |
| `mobile/scripts/` | nimic | nimic | se verifică la următoarea versiune |
| Versiunea MediaPipe | deploy | reîncărcare | versiune nouă |
| Documentație, `design/` | nimic | nimic | nimic |

Reguli:

1. **Zilnic lucrăm pe web.** Verificăm pe telefon prin aplicația de dezvoltare, fără build.
2. **Build Android de test** doar după o modificare nativă.
3. **Versiune Android** când avem un set de modificări care merită trimis, nu la fiecare commit.
4. **API-ul rămâne compatibil.** Unii vor avea versiuni vechi ale aplicației, deci adăugăm câmpuri, nu le schimbăm pe cele existente.

Pe Render setăm la „Ignored Paths” `mobile/**`, `design/**` și `*.md`. Un push care atinge numai aceste fișiere nu mai declanșează deploy automat.

## 5. Cum ținem timpul de build mic

### Cel mai important: evităm build-ul

Aplicația de dezvoltare se instalează o singură dată și încarcă jocul de pe PC, prin cablul USB:

```text
telefon: http://localhost:3107  →  adb reverse  →  PC: serverul în modul mock
```

- Modificările din `public/` se văd după reîncărcare.
- Camera ar trebui să meargă fără certificat, pentru că `localhost` este considerat sigur.
- Nu depinde de Wi-Fi, de firewall sau de adresa IP a PC-ului.
- `adb reverse` se reface la fiecare reconectare a telefonului, așa că îl pune comanda de pornire.

Aplicația de dezvoltare are alt identificator (`.dev`) și altă iconiță, ca să stea pe telefon lângă cea finală.

### Când build-ul este necesar

În `mobile/android/gradle.properties`:

```properties
org.gradle.configuration-cache=true
org.gradle.caching=true
org.gradle.workers.max=2
org.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=768m -Dfile.encoding=UTF-8
```

- 1,5 GB ajung pentru acest proiect mic. PC-ul are 16 GB RAM, dar adesea sub 2 GB liberi, iar mai mult ar încetini totul.
- În dezvoltare construim doar varianta debug, fără minificare. R8 rulează numai la versiunea finală.
- Un singur modul Android și cât mai puține pluginuri. Fără cod C++.
- Nu folosim `clean` în mod obișnuit: aruncă tot ce s-a construit deja.
- Folosim un telefon real în locul emulatorului, care ar consuma mult din memoria PC-ului.
- Discul C: are aproximativ 18 GB liberi, iar cache-ul Gradle stă acolo. Dacă se umple, îl mutăm pe E: cu `GRADLE_USER_HOME`.

Măsurat la 31 decembrie 2026, cu tot cu instalarea pe telefon:

| Build | Durată |
|---|---|
| Primul, cu descărcarea Gradle și a bibliotecilor | 4 min 5 s |
| Fără modificări | 17 s |
| După o modificare nativă mică | 16 s |

### Mărimea aplicației

`public/` are 30 MB, din care 20 MB sunt sunete. Se adaugă aproximativ 11 MB pentru motorul MediaPipe.

- Convertim fișierele WAV într-un format comprimat.
- Includem doar varianta MediaPipe folosită; pachetul npm conține trei, a câte 10–11 MB.

## 6. Comenzi

Rulate din `mobile/`:

| Comandă | Ce face | Build Android |
|---|---|---|
| `npm run dev` | pornește serverul mock, leagă telefonul prin USB și deschide aplicația | nu |
| `npm run install:dev` | construiește și instalează aplicația de dezvoltare | da, debug |
| `npm run release` | copiază jocul în `www/`, verifică și construiește pachetul final | da, complet |

Protecții:

- `npm run dev` pornește **întotdeauna** serverul cu `MOCK_AI=true`, `NODE_ENV=development` și fără cheie Gemini.
- Aplicația de dezvoltare folosește numai serverul mock de pe PC. Doar versiunea finală are adresa de pe Render.
- `npm run release` se oprește dacă în configurație a rămas adresa de dezvoltare. Altfel, aplicația instalată ar porni cu ecran alb.
- Cheia de semnare și parolele ei nu intră în git. Cheia are nevoie de o copie de siguranță: fără ea, o versiune nouă nu se mai poate instala peste cea veche.

## 7. Verificare automată

La început, build-urile rulează local. Dacă proiectul crește, adăugăm GitHub Actions cu două fluxuri separate:

- **web:** pornește la schimbări în `public/` sau `server/`;
- **android:** pornește la schimbări în `mobile/` sau manual, pentru o versiune.

## 8. Etape

1. **Pregătire:** făcută.
2. **Backend pregătit:** făcut.
3. **Aplicația minimă:** făcută. Pe un Galaxy S24, un joc scurt cu scor simulat merge până la clasament; cu detecția mâinii pornită, pagina rulează la aproximativ 52 de cadre pe secundă și camera la 33.
4. **Comportament de telefon:** făcut și verificat pe același telefon: butonul Înapoi, camera oprită în fundal, fonturi incluse. Ecranul pentru camera refuzată nu a fost încă încercat.
5. **Pachetul final:** sunete comprimate, semnare, test pe cel puțin două telefoane.
6. **Instalare în familie:** APK-ul se copiază pe telefoane și se instalează manual; versiunile noi se instalează peste cea veche.

Etapa 3 răspunde la cea mai mare necunoscută: cât de fluid merg camera și detecția mâinii pe telefon. Dacă nu iese, revedem planul înainte să investim în rest.

## 9. Decizii de luat

| Decizie | Recomandare | Până când |
|---|---|---|
| Adresa serverului și cheia de semnare | vezi mobile/README.md | prima versiune pentru familie |

Decis: identificatorul `app.family.partygame`, neutru, ca numele jocului să se poată schimba; APK doar pentru familie, fără Google Play; scorul vine de la același backend ca pe web.

## Surse

- [Capacitor 9: ghid de actualizare](https://capacitorjs.com/docs/updating/9-0) și [configurare](https://capacitorjs.com/docs/config)
- [Șablonul Android din Capacitor](https://github.com/ionic-team/capacitor/tree/main/android-template)
- [Android: optimizarea build-ului](https://developer.android.com/build/optimize-your-build) și [Gradle: performanță](https://docs.gradle.org/current/userguide/performance.html)
- [Render: filtre de build](https://render.com/docs/monorepo-support)
- [Termenii Gemini API](https://aistudio.google.com/docs/terms)
