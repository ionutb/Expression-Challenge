# Arhitectura aplicației Android

Stare: **propunere, nimic implementat**. Scris la 30 decembrie 2026.

## Pe scurt

- **Tehnologie:** Capacitor 9. Jocul web actual rulează într-o aplicație Android instalabilă, cu acces la funcții native.
- **Organizare:** același repository, cu tot ce ține de Android într-un folder separat, `mobile/`.
- **Build rapid:** în dezvoltare, aplicația de pe telefon încarcă jocul de pe PC. Pentru modificări de joc nu se face build Android, doar se reîncarcă pagina.
- **Build Android:** numai când se schimbă ceva nativ sau când pregătim o versiune de distribuit.
- **Distribuție:** APK instalat direct pe telefoanele familiei. Aplicația nu va fi publicată în Google Play.
- **De decis:** cine evaluează grimasa, Gemini sau telefonul (vezi secțiunea 2).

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
| Gradle / plugin Android | 9.8.2 / 9.4.1 | Gradle 9.6.0; 9.8.2 se descarcă la primul build |
| Java | cel din Android Studio | 25 în Android Studio, dar comanda `java` din PATH este versiunea 8 |

Pentru build din terminal setăm `JAVA_HOME` la `E:\Android Studio\jbr` și `ANDROID_HOME` la `E:\AndroidSDK`. Că Java 25 merge cu această combinație se confirmă la primul build.

## 2. Decizia principală: cine evaluează grimasa

Aplicația este doar pentru familie, deci regulile Google Play nu se aplică. Rămân trei lucruri legate de Gemini:

- **Termenii API-ului** (în vigoare din 23 martie 2026) interzic folosirea în aplicații destinate persoanelor sub 18 ani sau probabil accesate de ele. În ce am citit nu apare o excepție pentru uz privat.
- **Fotografiile copiilor:** pe varianta gratuită, Google poate folosi conținutul trimis pentru îmbunătățirea produselor, iar oameni îl pot vedea. Pe varianta plătită nu îl folosește pentru îmbunătățirea produselor, dar îl păstrează o perioadă limitată.
- **Site-ul de pe Render este public**, chiar dacă APK-ul nu este: cine găsește adresa poate consuma creditele. Dacă rămâne Gemini, serverul are nevoie de un cod de familie și de o limită de cereri.

**Recomandare: evaluarea direct pe telefon**, cu MediaPipe Face Landmarker. Este în aceeași bibliotecă pe care o folosim deja pentru mână și dă valori pentru mișcările feței: gură deschisă, sprâncene ridicate, zâmbet, ochi închiși.

- Fotografia nu mai pleacă de pe telefon.
- Nu mai consumă credite și poate merge fără internet.
- Fiecare provocare are nevoie de o „rețetă” de expresie. Exemplu: speriat = gură deschisă + ochi mari + sprâncene ridicate.
- Feedbackul vine din replici scrise dinainte, nu mai e generat.
- Aplicația crește cu încă un model.

Evaluarea ar sta în spatele unei interfețe comune (`evaluateImage`), ca să putem schimba metoda fără să atingem ecranele. Merită un prototip mic, pe web, **înainte** de aplicația Android: dacă scorurile nu par corecte, aflăm devreme.

Poreclele personalizate folosesc și ele Gemini pentru voce. În aplicație, vocea ar rula numai pentru poreclele deja înregistrate; celelalte apar doar scrise.

Aceasta nu este consultanță juridică.

## 3. Structura proiectului

```text
Expression Challenge/
├── public/                  jocul: sursa unică pentru web și Android
├── server/                  API-ul și site-ul web
└── mobile/                  tot ce ține de Android
    ├── package.json         dependențele Capacitor, separate de cele web
    ├── capacitor.config.js
    ├── scripts/             pregătirea fișierelor și comenzile
    ├── www/                 generat, ignorat de git
    └── android/             proiectul Android, păstrat în git
```

`mobile/` are propriul `package.json`, ca instalarea și deploy-ul web să nu descarce nimic legat de Android.

`www/` se generează din `public/` și din fișierele MediaPipe. Nu se editează manual.

### Ce trebuie adaptat în joc

- **Adresa serverului:** `apiClient.js` și `playerNameAudioCache.js` folosesc acum căi de tip `/api/...`. În aplicație acestea ar căuta serverul pe telefon. Adresa se citește dintr-o configurație: goală pe web, completă în aplicație.
- **Serverul, dacă rămâne folosit:** trebuie să accepte cereri de la originea aplicației (`https://localhost`). Ruta pentru porecle respinge acum originile străine. Permiterea originii **nu** este autentificare: oricine o poate imita.
- **Limită de cereri:** `/api/evaluate` nu are niciuna. Dacă rămâne Gemini, este obligatorie, altfel altcineva poate consuma creditele.
- **Camera:** permisiunea se declară în manifestul Android. Capacitor o cere utilizatorului când jocul pornește camera. Dacă este refuzată, afișăm un ecran care explică ce e de făcut.
- **Comportament de telefon:** butonul Înapoi, oprirea camerei și a muzicii când aplicația trece în fundal, ecran care nu se stinge în timpul rundei, spațiu pentru bara de sus și decupajul camerei.
- **Fonturi:** vin acum de la Google Fonts. Pentru mers fără internet trebuie incluse în aplicație.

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
org.gradle.parallel=true
org.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1g -Dfile.encoding=UTF-8
```

- 3 GB este un punct de pornire pentru acest PC (16 GB RAM, 4 procesoare logice). Se ajustează după măsurători.
- În dezvoltare construim doar varianta debug, fără minificare. R8 rulează numai la versiunea finală.
- Un singur modul Android și cât mai puține pluginuri. Fără cod C++.
- Nu folosim `clean` în mod obișnuit: aruncă tot ce s-a construit deja.
- Folosim un telefon real în locul emulatorului, care ar consuma mult din memoria PC-ului.
- Discul C: are aproximativ 18 GB liberi, iar cache-ul Gradle stă acolo. Dacă se umple, îl mutăm pe E: cu `GRADLE_USER_HOME`.

Nu am măsurat încă niciun build. La primul notăm trei timpi: de la zero, fără modificări și după o modificare nativă mică. Optimizăm mai departe numai dacă cifrele o cer.

### Mărimea aplicației

`public/` are 30 MB, din care 20 MB sunt sunete. Se adaugă aproximativ 11 MB pentru motorul MediaPipe.

- Convertim fișierele WAV într-un format comprimat.
- Includem doar varianta MediaPipe folosită; pachetul npm conține trei, a câte 10–11 MB.

## 6. Comenzi propuse

Rulate din `mobile/`:

| Comandă | Ce face | Build Android |
|---|---|---|
| `npm run dev` | pornește serverul mock, leagă telefonul prin USB și deschide aplicația | nu |
| `npm run install:dev` | construiește și instalează aplicația de dezvoltare | da, debug |
| `npm run release` | copiază jocul în `www/`, verifică și construiește pachetul final | da, complet |

Protecții:

- `npm run dev` pornește **întotdeauna** serverul cu `MOCK_AI=true`, `NODE_ENV=development` și fără cheie Gemini.
- `npm run release` se oprește dacă în configurație a rămas adresa de dezvoltare. Altfel, aplicația instalată ar porni cu ecran alb.
- Cheia de semnare și parolele ei nu intră în git. Cheia are nevoie de o copie de siguranță: fără ea, o versiune nouă nu se mai poate instala peste cea veche.

## 7. Verificare automată

La început, build-urile rulează local. Dacă proiectul crește, adăugăm GitHub Actions cu două fluxuri separate:

- **web:** pornește la schimbări în `public/` sau `server/`;
- **android:** pornește la schimbări în `mobile/` sau manual, pentru o versiune.

## 8. Etape

1. **Pregătire:** salvăm în git modificările actuale.
2. **Prototip de evaluare pe dispozitiv**, pe web: 3–4 provocări, comparate cu ce ne așteptăm.
3. **Aplicația minimă:** Capacitor, camera și un joc întreg pe telefonul real. Măsurăm build-ul și fluiditatea.
4. **Comportament de telefon:** butonul Înapoi, fundal, permisiuni, iconiță, fonturi incluse.
5. **Pachetul final:** sunete comprimate, semnare, test pe cel puțin două telefoane.
6. **Instalare în familie:** APK-ul se copiază pe telefoane și se instalează manual; versiunile noi se instalează peste cea veche.

Etapele 2 și 3 răspund la cele mai mari necunoscute. Dacă una nu iese, revedem planul înainte să investim în rest.

## 9. Decizii de luat

| Decizie | Recomandare | Până când |
|---|---|---|
| Evaluare pe telefon sau Gemini | pe telefon | înainte de etapa 3 |
| Identificatorul aplicației | unul neutru, independent de numele jocului; schimbat mai târziu, Android o vede ca pe altă aplicație | etapa 3 |

Decis: APK doar pentru familie, fără Google Play.

## Surse

- [Capacitor 9: ghid de actualizare](https://capacitorjs.com/docs/updating/9-0) și [configurare](https://capacitorjs.com/docs/config)
- [Șablonul Android din Capacitor](https://github.com/ionic-team/capacitor/tree/main/android-template)
- [Android: optimizarea build-ului](https://developer.android.com/build/optimize-your-build) și [Gradle: performanță](https://docs.gradle.org/current/userguide/performance.html)
- [Render: filtre de build](https://render.com/docs/monorepo-support)
- [Termenii Gemini API](https://aistudio.google.com/docs/terms)
