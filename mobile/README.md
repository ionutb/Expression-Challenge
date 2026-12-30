# Aplicația Android

Jocul din `public/`, împachetat cu Capacitor. Folosește același server ca varianta web. Se instalează direct, din APK, numai pe telefoanele familiei.

## Pregătire

Node 24+, Android Studio cu Android SDK 37 și un telefon cu „Depanare USB” activată. Apoi, în `mobile/`:

```powershell
npm install
```

Scripturile caută SDK-ul în `ANDROID_HOME` sau `E:/AndroidSDK`, iar Java în `ANDROID_STUDIO_JAVA` sau `E:/Android Studio/jbr`.

## Comenzi (din `mobile/`)

| Comandă | Ce face |
| --- | --- |
| `npm run install:dev` | Construiește și instalează aplicația de dezvoltare. Necesară prima dată și după modificări în `android/`. |
| `npm run dev` | Pornește serverul cu scoruri simulate și deschide aplicația. Fără build. |
| `node scripts/build.js bundled` | Aplicația de dezvoltare, dar cu jocul inclus, ca în varianta finală. |
| `npm run release` | Construiește APK-ul semnat pentru familie, în `out/`. |
| `npm run icons` | Redesenează iconița din imaginea prezentatorului. |

„Expression DEV” (iconiță verde) încarcă jocul de pe PC prin cablul USB. Stă lângă varianta familiei, fără să o înlocuiască. `npm run dev` nu folosește niciodată Gemini real.

`www/` este generat la fiecare build; modificările se fac în `public/`.

## Varianta pentru familie

1. Copiază `release.config.example.json` în `release.config.json` și scrie adresa https a serverului.
2. Creează cheia de semnare, o singură dată (vezi mai jos).
3. La fiecare versiune nouă, mărește `version` din `package.json`.
4. Rulează `npm run release` și trimite APK-ul din `out/` pe telefoane.

Serverul trebuie să aibă `FAMILY_CODE` setat. Codul se scrie în aplicație la prima pornire și nu este inclus în APK.

### Cheia de semnare

Din `mobile/android/`; comanda cere o parolă, pe care o alegi tu:

```powershell
& "E:\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore family.jks -alias family -keyalg RSA -keysize 4096 -validity 10000
```

Creează apoi `mobile/android/keystore.properties`:

```properties
storeFile=family.jks
storePassword=parola-ta
keyAlias=family
keyPassword=parola-ta
```

Păstrează o copie a fișierului `family.jks` și a parolei în afara acestui PC. Fără ele, o versiune nouă nu se mai poate instala peste cea veche: aplicația trebuie dezinstalată întâi. Ambele fișiere sunt ignorate de git.

## Dacă build-ul nu poate descărca

AVG și Avast scanează traficul https cu un certificat propriu, pe care Java nu îl cunoaște („PKIX path building failed”). Scripturile rezolvă asta singure, cu o listă de certificate folosită numai aici: `android/.gradle/java-trust.p12`. Dacă antivirusul își schimbă certificatul, șterge fișierul și rulează din nou. Un build pornit din Android Studio nu folosește această listă, deci prima dată construiește din linia de comandă.
