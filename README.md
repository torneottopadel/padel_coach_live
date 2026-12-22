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

## Beta 0.17

Report Live apre la selezione dei giocatori senza fermare il cronometro. La vista di squadra richiede una o due coppie complete. Tocca i nomi sotto le barre per confrontare i compagni. Dal cambio confronta il periodo corrente con quello tra i due cambi precedenti, oppure con l'inizio della partita al primo cambio. Il conteggio dei game vinti rimane quello della squadra anche filtrando gli eventi.

Il campo rispetta l’orientamento scelto prima di avviare la sessione. Le viste live seguono le posizioni correnti. Il PDF conserva le posizioni iniziali. Sui campi interattivi usa due dita per lo zoom, un doppio tocco per ripristinarlo, un tocco per leggere gli eventi vicini.

Allenamento libero accetta un numero libero di set. Una parità non assegna vittorie. Nel formato al meglio dei tre set la partita termina alla seconda vittoria o dopo il terzo set.

Il catalogo base contiene Bandeja, Palla sui piedi, Pallonetto, Servizio, Vibora e Volee. Il servizio offre Primo e Secondo, solo in difesa. Per i salvataggi precedenti si mantengono lo storico degli eventi, le voci personalizzate e le configurazioni di zona modificate compatibili.

Con l’anteprima su localhost:4173 esegui anche `node live.test.mjs`, `node wheel.test.mjs`, `node markers.test.mjs` e `node cards.test.mjs`.

## Beta 0.18

Trascina un vincente su un errore avversario dello stesso game per associare i due eventi. Nel Report Live attiva Collega per modificare gli abbinamenti. Il Killer Point si trova in fondo alla rotella e conserva l’esito originale sotto il marcatore nero.

Report essenziale ripristina una pagina di coaching e una scheda per squadra e giocatore. Le quote di errore si riferiscono agli eventi annotati. Per ogni set il confronto divide a metà il tempo fino all’ultima osservazione oppure usa i game se mancano tempi attendibili. Occorrono almeno tre eventi per fase. Il rapporto tra colpo avversario e zona dell’errore usa solo abbinamenti espliciti. Un singolo episodio è segnalato come tale.

Con l’anteprima su 127.0.0.1:4173 esegui `node rally.test.mjs` per provare trascinamento touch, annullamento, cronologia e riapertura offline.
