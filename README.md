# Padel Coach Live

Lavagna per osservazioni selettive a bordo campo. Il punteggio è manuale e indipendente dagli eventi. La sessione corrente resta in IndexedDB sul dispositivo. Esporta il PDF prima di iniziare una nuova partita.

## Sviluppo

Con Node.js 24 esegui `npm ci` e `npm run dev`.

## Build e verifica offline

Esegui `npm run build` e poi `npm run preview -- --host 127.0.0.1`. Con Chrome installato e l'anteprima sulla porta 4173, esegui `npm test` in un secondo terminale. Per generare le anteprime iPad usa `node preview.mjs`.

Distribuisci la cartella dist su HTTPS. Apri l'app online la prima volta per consentire il caricamento della cache offline.

## Versioni

Per ogni nuova release beta incrementa la versione minore di una unità (Beta 0.5, Beta 0.6, Beta 0.7, …). Usa ad esempio `npm version 0.6.0-beta --no-git-tag-version`. L'intestazione e le impostazioni leggono la versione da package.json. I singoli commit della stessa release mantengono il numero corrente.
