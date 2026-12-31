# Expression Challenge

Aplicație locală pentru un joc de imitare a expresiilor faciale. Camera web este sursa implicită; încărcarea de fișiere rămâne disponibilă pentru testare.

## Pornire

1. Instalează Node.js 20 sau mai nou.
2. Rulează `npm install` în directorul proiectului.
3. Copiază `.env.example` în `.env` și completează `GEMINI_API_KEY` cu o cheie creată în Google AI Studio. `GEMINI_MODEL` este modelul principal (implicit `gemini-flash-latest`), iar `GEMINI_FALLBACK_MODEL` este folosit automat dacă modelul principal răspunde cu 503 sau expiră timpul de așteptare (implicit `gemini-3.5-flash-lite`). Timpul maxim per încercare este 90 de secunde și poate fi schimbat prin `GEMINI_TIMEOUT_MS`.
4. Rulează `npm start` și deschide `http://localhost:3000` (sau `https://localhost:3000` după configurarea certificatelor de mai jos).

Cheia Gemini se configurează numai în `.env` pe server. Nu o introduce în fișierele din `public/`.

În modul webcam, MediaPipe Hand Landmarker pornește implicit în browser. Când detectează palma deschisă ridicată, afișează o numărătoare vizibilă de 3 secunde și capturează fotografia; comutatorul de pe ecran poate opri detecția, iar butonul manual face poza imediat. Fișierul video nu este trimis pentru detecție, iar fotografia capturată se transmite numai când jucătorul apasă evaluarea. Biblioteca MediaPipe este servită din pachetul instalat de npm, iar modelul din `public/models/hand_landmarker.task`.

Local, `MOCK_AI=true` returnează imediat un scor aleatoriu. În ecranul rundei, tastele `1`–`5` forțează categoria low, moderate, high, very high sau perfect înainte de evaluare. În producție (`NODE_ENV=production`), serverul folosește întotdeauna Gemini, chiar dacă `MOCK_AI` lipsește sau este setat accidental la `true`. Modul mock blochează și sinteza vocală a poreclelor personalizate: jocul sare peste nume și redă direct provocarea.

### Deploy pe Render

În **Dashboard → serviciul web → Environment**, adaugă `GEMINI_API_KEY` cu cheia din Google AI Studio. Poți seta și `MOCK_AI=false` explicit. Render setează `NODE_ENV=production`; în acest mod evaluările nu sunt mock-uite. După salvarea variabilelor, Render redeployează serviciul. Nu adăuga cheia în GitHub sau în codul din `public/`.

**Adaugă și `FAMILY_CODE` înainte de deploy.** Fără el, serverul care folosește Gemini refuză evaluările.

### Codul de familie și limitele

- `FAMILY_CODE` are cel puțin 8 caractere. Jocul îl cere o singură dată pe fiecare dispozitiv și îl păstrează în `localStorage`. Literele mari sau mici nu contează.
- Este obligatoriu când se folosește Gemini. În modul mock se cere numai dacă variabila este completată.
- Protejează `POST /api/evaluate` și `POST /api/narration/name`. Clientul îl trimite în antetul `X-Family-Code`, codificat cu `encodeURIComponent`. `POST /api/family-code` verifică un cod fără să consume nimic.
- După 10 coduri greșite de la aceeași adresă IP, serverul refuză alte încercări timp de 10 minute.
- Se pot evalua cel mult 15 poze pe minut de la aceeași adresă IP și 300 pe zi în total. Limita zilnică se schimbă cu `EVALUATE_DAILY_LIMIT`.
- Contoarele stau în memorie, deci pornesc de la zero la fiecare repornire a serverului. Pentru un plafon sigur al costurilor, setează și o limită de buget în contul Google.
- Ca să schimbi codul, modifică variabila: dispozitivele îl vor cere din nou.

### Aplicația Android

Se află în `mobile/` și folosește același joc și același server. Comenzile sunt în [mobile/README.md](mobile/README.md), iar deciziile în [ARHITECTURA-ANDROID.md](ARHITECTURA-ANDROID.md).

### Calibrarea evaluării pe dispozitiv

Pagina `/proba-grimase.html` încearcă o evaluare a grimasei direct în browser, fără Gemini. Când jocul primește un scor real de la Gemini, browserul salvează local comparația (`public/js/geminiComparison.js`): scorul Gemini, media juraților, mișcările feței cerute și văzute de Gemini și cele măsurate de MediaPipe. Nu salvează poze sau porecle. Comparațiile se văd și se copiază din aceeași pagină; scorurile mock nu se înregistrează.

## Contracte și module

- `FileInputAdapter` furnizează `File` și URL de previzualizare și implementează `mount`, `reset`, `destroy`. Un viitor adapter poate păstra același contract.
- `GameEngine` gestionează stările, participanții, rundele și punctajul; nu citește DOM-ul și nu cunoaște sursa imaginii.
- `apiClient` trimite fișierul și normalizează erorile HTTP.
- `UIRenderer` proiectează starea în interfață și leagă acțiunile utilizatorului.
- Endpoint-ul `POST /api/evaluate` validează multipart-ul, procesează imaginea în memorie cu Sharp și apelează Gemini prin SDK-ul oficial `@google/genai`.

Acceptă JPEG, PNG și WebP de maximum 5 MB. Serverul rotește după EXIF, redimensionează fără mărire în limita 800×800 și convertește la JPEG calitate 80. Pragul de potrivire este 60.

## Juriul

După fiecare poză notează patru jurați și președintele juriului. Dispozitivul jucătorului măsoară cu MediaPipe cele 12 mișcări ale feței (`public/js/faceDetector.js`, `public/js/faceMoves.js`) și le trimite odată cu poza. Serverul le compară cu rețetele fiecărui jurat (`server/services/jury.js`). Președintele este Gemini, care vede poza întreagă și dă o notă și un comentariu, într-o singură cerere.

- Scorul final este jumătate nota președintelui și jumătate media celor patru jurați; de la 95 în sus devine 100. Nota președintelui rămâne în răspuns ca `geminiScore`.
- Dacă Gemini nu răspunde, contează numai jurații.
- Dacă dispozitivul nu găsește fața, jurații folosesc mișcările văzute de Gemini (`measuredBy: "gemini"`). Dacă lipsesc și acestea, rămâne numai nota Gemini.
- Fiecare jurat are rețetele unui model: Bunica Zâmbilica (ChatGPT), Contele Strâmbă-Nas (Grok), Jean Claude (Claude) și Jimmy (Gemini).
- Numele, replicile și desenele provizorii sunt în `public/js/jury.js`.
- Gusturile vin din `specs/`: răspunsurile mai multor modele la `design/gemini-recipes/prompt.txt`. După o modificare acolo, rulează `node scripts/buildJuryRecipes.js`.
- În modul mock, jurații notează fața adevărată, dacă dispozitivul o găsește; numai președintele este simulat. Tastele 1–5 și pozele fără față folosesc o față simulată.

## Salvarea pozelor

Pe ecranul final, o atingere pe o poză din galerie o deschide pe tot ecranul, cu ramă polaroid, povestea, porecla și scorul (`public/js/polaroid.js` o desenează, `public/js/photoViewer.js` o arată). Imaginea afișată este exact cea salvată.

- **Web:** „Salvează” descarcă un JPEG. „Trimite” apare numai unde browserul poate trimite fișiere.
- **Android:** codul nativ din `PhotoKeeper.java` salvează în galerie, în albumul „Expression Challenge”, și deschide meniul de trimitere. Salvarea cere Android 10; pe versiuni mai vechi rămâne „Trimite”.

Pozele nu se salvează singure: dispar când începe un joc nou sau se închide jocul.

## Cameră web și upload de test

Camera web este activată implicit prin flagul `WEBCAM_INPUT_ENABLED` din `public/js/config.js`. Pentru a testa upload-ul static, deschide aplicația cu `http://localhost:3000/?input=file`. Camera cere permisiune în browser și funcționează pe `localhost` sau într-un context HTTPS. Captura este redusă local la cel mult 1280 px și transmisă prin același contract `File` folosit de adapterul de fișiere.

## Narațiunea provocărilor

Provocările și poreclele implicite sunt narate cu Gemini 3.8 Flash TTS, vocea Mako (`en-us-mako`) și stil de prezentator de game show energic. Audio-ul static este generat o singură dată și salvat în `public/audio/challenges`; fișierele WAV comise în Git sunt servite fără apeluri TTS în joc. O poreclă personalizată este sintetizată o singură dată la prima folosire, apoi păstrată în IndexedDB în browser pentru jocurile următoare pe același dispozitiv. Serverul păstrează și un cache în memorie și limitează cererile de sinteză a numelor.

După evaluare se redă aleatoriu un efect de public din categoria scorului: 0–39 low, 40–59 moderate, 60–79 high, 80–99 very high, iar 100 perfect. La 100, Mako exclamă mai întâi „Notă perfectă!!”, apoi urmează efectul de celebrare.

Pentru a completa ori regenera cache-ul static după schimbarea expresiilor sau poreclelor implicite, configurează `GEMINI_API_KEY` în `.env` și rulează `npm run generate:challenge-audio`. Scriptul sare peste fișierele WAV deja generate. Muzica poate fi pornită și pe ecranul de configurare, apoi se rotește în timpul rundelor.

## HTTPS local

`localhost` este deja considerat context sigur de browserele moderne pentru accesul la cameră, chiar și prin HTTP. Pentru a testa HTTPS explicit sau pentru a folosi un alt hostname local, poți genera un certificat local de încredere cu [mkcert](https://github.com/FiloSottile/mkcert):

```powershell
New-Item -ItemType Directory -Force certs
mkcert -install
mkcert -cert-file certs/localhost.pem -key-file certs/localhost-key.pem localhost 127.0.0.1 ::1
```

Completează apoi în `.env`:

```dotenv
HTTPS_CERT_FILE=certs/localhost.pem
HTTPS_KEY_FILE=certs/localhost-key.pem
```

Repornește serverul și deschide `https://localhost:3000`. Calea certificatului și a cheii sunt relative la directorul proiectului. Nu comite cheia privată; directorul `certs/` este ignorat de Git. Pentru găzduire publică, folosește TLS-ul oferit de platforma de hosting și păstrează certificatul privat în secret managerul ei.

## Imagini

Ilustrațiile se pregătesc cu `node scripts/prepareArtwork.js <folder>`, care le micșorează și le salvează ca WebP în `public/images/`. Fiecare provocare folosește automat `public/images/challenges/challenge-NN.webp`, în ordinea din `public/js/challenges.js`; dacă imaginea lipsește, jocul afișează un înlocuitor.
