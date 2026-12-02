# Expression Challenge

Aplicație locală pentru un joc de imitare a expresiilor faciale. Camera web este sursa implicită; încărcarea de fișiere rămâne disponibilă pentru testare.

## Pornire

1. Instalează Node.js 20 sau mai nou.
2. Rulează `npm install` în directorul proiectului.
3. Copiază `.env.example` în `.env` și completează `GEMINI_API_KEY` cu o cheie creată în Google AI Studio. `GEMINI_MODEL` este modelul principal (implicit `gemini-flash-latest`), iar `GEMINI_FALLBACK_MODEL` este folosit automat dacă modelul principal răspunde cu 503 sau expiră timpul de așteptare (implicit `gemini-3.5-flash-lite`). Timpul maxim per încercare este 90 de secunde și poate fi schimbat prin `GEMINI_TIMEOUT_MS`.
4. Rulează `npm start` și deschide `http://localhost:3000`.

Cheia Gemini se configurează numai în `.env` pe server. Nu o introduce în fișierele din `public/`.

Implicit, `MOCK_AI=true` returnează imediat un rezultat demonstrativ și nu apelează Gemini. Setează `MOCK_AI=false` în `.env` pentru evaluarea reală.

## Contracte și module

- `FileInputAdapter` furnizează `File` și URL de previzualizare și implementează `mount`, `reset`, `destroy`. Un viitor adapter poate păstra același contract.
- `GameEngine` gestionează stările, participanții, rundele și punctajul; nu citește DOM-ul și nu cunoaște sursa imaginii.
- `apiClient` trimite fișierul și normalizează erorile HTTP.
- `UIRenderer` proiectează starea în interfață și leagă acțiunile utilizatorului.
- Endpoint-ul `POST /api/evaluate` validează multipart-ul, procesează imaginea în memorie cu Sharp și apelează Gemini prin SDK-ul oficial `@google/genai`.

Acceptă JPEG, PNG și WebP de maximum 5 MB. Serverul rotește după EXIF, redimensionează fără mărire în limita 800×800 și convertește la JPEG calitate 80. Pragul de potrivire este 60.

## Cameră web și upload de test

Camera web este activată implicit prin flagul `WEBCAM_INPUT_ENABLED` din `public/js/config.js`. Pentru a testa upload-ul static, deschide aplicația cu `http://localhost:3000/?input=file`. Camera cere permisiune în browser și funcționează pe `localhost` sau într-un context HTTPS. Captura este redusă local la cel mult 1280 px și transmisă prin același contract `File` folosit de adapterul de fișiere.
