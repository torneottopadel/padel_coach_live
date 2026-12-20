# Padel Coach – deploy su Vercel

Sito statico: nessuna build, nessuna dipendenza.

## Deploy da terminale
```
cd padel-coach-vercel
npx vercel --prod
```
Alla prima esecuzione: login, poi risposte predefinite; se chiede il framework scegli "Other".
Il flag `--prod` rende pubblico l'indirizzo `.vercel.app` (le anteprime possono richiedere il login).

## Deploy da GitHub
Metti la cartella in un repository, poi su vercel.com: Add New → Project → importa il repository.
Framework "Other", nessun comando di build, cartella di output vuota (root).

## Su iPad / iPhone
Apri l'indirizzo in Safari → Condividi → "Aggiungi alla schermata Home": parte a schermo intero e funziona anche offline.

## Aggiornare
Modifica `index.html` e rilancia `npx vercel --prod`. Il service worker scarica prima la versione nuova (network-first).
