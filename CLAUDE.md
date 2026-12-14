# Nettuno Gold — istruzioni per Claude Code

- Rispondi sempre in **italiano**, a parole semplici.
- **Prima di tutto leggi `documentazione/LEGGIMI-PRIMA.md`** e i file che
  indica. La cartella `documentazione/` è un repository privato separato,
  clonato qui ed escluso da questo repository (che è pubblico). Se manca,
  chiedi all'utente di clonarla:
  `git clone https://github.com/nettunogold/nettunogold_documentazione.git documentazione`.
- Si lavora sul ramo **`admin`**, con commit locali. **Mai** push o merge su
  `main` senza l'ok esplicito dell'utente: ogni deploy di produzione consuma
  crediti Netlify.
- In questo repository solo codice: niente documenti interni, niente
  segreti. `.env.local` non si stampa e non si carica con `source`.
- Il localhost usa il database Supabase vero: prima di modificare o
  cancellare dati, chiedi.
