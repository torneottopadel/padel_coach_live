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

La PWA verifica gli aggiornamenti all’avvio, al ritorno in primo piano, alla riconnessione e ogni minuto in primo piano. Carica automaticamente la versione nuova. Puoi anche scegliere Impostazioni → Dispositivo → Forza aggiornamento. Il ricaricamento rimuove la chiave API tenuta in memoria. Schermo sempre acceso, vibrazione e schermo intero dipendono dal dispositivo e dal browser.

## Analisi facoltativa

La funzione Vercel `api/analysis.js` richiede HTTPS e una chiave OpenAI fornita in Impostazioni → Analisi IA. La chiave viene mantenuta nella memoria della pagina, esclusa dal salvataggio locale e inviata al server del progetto solo per l’esportazione con IA. Usa solo installazioni fidate. L’API può comportare costi. Nomi, note, coordinate e testo dei colpi personalizzati sono esclusi. La funzione invia i conteggi aggregati a OpenAI con store disattivato. In assenza di rete, chiave o funzione server il report usa suggerimenti locali. Per testare il server senza chiamate reali usa `node --test analysis.test.mjs`. La sola anteprima Vite non esegue le funzioni Vercel.

## File della partita

In Impostazioni → File, Salva partita esporta un JSON con nomi, note, eventi, impostazioni, punteggio e cronometro. La chiave OpenAI è esclusa. Scegli una cartella locale o sincronizzata nel selettore del dispositivo. Se il browser scarica direttamente il file, spostalo da Download. Su iPad usa anche Condividi o salva in File quando disponibile.

Ripristina da file controlla formato e contenuto prima della conferma. La conferma sostituisce la sessione, senza unire partite diverse. Il tempo trascorso fra esportazione e ripristino non viene aggiunto al cronometro. Il file è in chiaro e va conservato in uno spazio privato.

Per il test offline del ripristino, avvia l'anteprima sulla porta 4173 ed esegui `node backup.test.mjs`. Per il test di migrazione passa a `node check-update.mjs` la cartella dist di una build precedente, ad esempio la Beta 0.6.
