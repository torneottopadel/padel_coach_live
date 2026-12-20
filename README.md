# Padel Coach Live

Lavagna per osservazioni selettive a bordo campo. Il punteggio è manuale e indipendente dagli eventi. La sessione corrente resta in IndexedDB sul dispositivo. Esporta il PDF prima di iniziare una nuova partita.

## Sviluppo

Con Node.js 24 esegui `npm ci` e `npm run dev`.

## Build e verifica offline

Esegui `npm run build` e poi `npm run preview -- --host 127.0.0.1`. Con Chrome installato e l'anteprima sulla porta 4173, esegui `npm test` in un secondo terminale. Per generare le anteprime iPad usa `node preview.mjs`.

Distribuisci la cartella dist su HTTPS. Apri l'app online la prima volta per consentire il caricamento della cache offline.

## Versioni

Per ogni nuova release beta incrementa la versione minore di una unità (Beta 0.5, Beta 0.6, Beta 0.7, …). Usa ad esempio `npm version 0.6.0-beta --no-git-tag-version`. L'intestazione e le impostazioni leggono la versione da package.json. I singoli commit della stessa release mantengono il numero corrente.

## Uso durante la partita

Focus mostra gli ultimi tre eventi del set sui lati osservati. Tocca un pallino per correggerlo, annullarlo o annotare un altro evento nella stessa posizione. Il comando Annulla nella barra ripristina anche una correzione o cancellazione.

In Impostazioni → Dispositivo puoi controllare gli aggiornamenti. L’app li cerca anche al ritorno in primo piano e quando torna la rete. Applica la nuova versione durante una pausa. Schermo sempre acceso, vibrazione e schermo intero dipendono dal dispositivo e dal browser.

## Analisi facoltativa

La funzione Vercel `api/analysis.js` richiede HTTPS e una chiave OpenAI fornita in Impostazioni → Analisi IA. La chiave viene mantenuta nella memoria della pagina, esclusa dal salvataggio locale e inviata al server del progetto solo per l’esportazione con IA. Usa solo installazioni fidate. L’API può comportare costi. Nomi, note, coordinate e testo dei colpi personalizzati sono esclusi. La funzione invia i conteggi aggregati a OpenAI con store disattivato. In assenza di rete, chiave o funzione server il report usa suggerimenti locali. Per testare il server senza chiamate reali usa `node --test analysis.test.mjs`. La sola anteprima Vite non esegue le funzioni Vercel.
