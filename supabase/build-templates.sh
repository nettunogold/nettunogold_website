#!/usr/bin/env bash
# Genera i modelli delle email di Supabase Auth (tema scuro).
# Uso: bash supabase/build-templates.sh  (poi si caricano con la Management API)
set -euo pipefail
cd "$(dirname "$0")/templates"

# $1 etichetta, $2 titolo, $3 testo, $4 blocco centrale, $5 nota finale
mk() { cat <<EOF
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Nettuno Gold</title>
</head>
<body style="margin:0;padding:0;background-color:#050506;" bgcolor="#050506">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#050506" style="background-color:#050506;">
<tr><td align="center" style="padding:40px 14px 32px;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px;">
<tr><td align="center" style="padding:0 0 28px;">
<img src="https://www.nettunogold.it/logo/nettuno-gold-emblem-180.png" width="52" height="58" alt="Nettuno Gold" style="display:block;margin:0 auto 14px;border:0;outline:none;">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1;letter-spacing:5px;color:#e2bd55;font-weight:bold;">NETTUNO&nbsp;GOLD</div>
</td></tr>

<tr><td bgcolor="#0f0f12" style="background-color:#0f0f12;border:1px solid #26221a;border-radius:24px;overflow:hidden;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td height="3" bgcolor="#c9a227" style="height:3px;line-height:3px;font-size:0;background-color:#c9a227;background-image:linear-gradient(90deg,#8c6a1d,#f0c75e,#8c6a1d);border-radius:24px 24px 0 0;">&nbsp;</td></tr>
<tr><td style="padding:36px 32px 34px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="font-size:11px;line-height:1;letter-spacing:3px;text-transform:uppercase;color:#c9a227;font-weight:bold;margin:0 0 14px;">$1</div>
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#f5f2ea;font-weight:800;letter-spacing:-0.3px;">$2</h1>
<p style="margin:0 0 28px;font-size:15px;line-height:1.65;color:#a7a39a;">$3</p>
$4
</td></tr>
</table>
</td></tr>

<tr><td align="center" style="padding:26px 20px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:#6f6b63;">$5</p>
<p style="margin:0;font-size:11px;line-height:1.6;color:#4f4c46;">Nettuno Gold · Villanova di Castenaso (BO) · <a href="https://www.nettunogold.it" style="color:#a8862c;text-decoration:none;">nettunogold.it</a></p>
</td></tr>
</table>

</td></tr>
</table>
</body>
</html>
EOF
}

CODE='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#16140f" style="background-color:#16140f;border:1px solid #3a3122;border-radius:18px;padding:26px 10px 24px;"><div style="font-family:SFMono-Regular,Menlo,Consolas,&#39;Courier New&#39;,monospace;font-size:40px;line-height:1;letter-spacing:14px;padding-left:14px;color:#f0c75e;font-weight:bold;">{{ .Token }}</div></td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:20px auto 0;"><tr><td bgcolor="#1a1813" style="background-color:#1a1813;border:1px solid #2c271d;border-radius:999px;padding:7px 14px;font-size:12px;line-height:1;color:#a7a39a;">&#9201;&nbsp; Valido 10 minuti &middot; usalo una sola volta</td></tr></table>'

SAFE="Se non hai richiesto tu questo codice, ignora l&#39;email: senza il codice nessuno può entrare nel tuo account."

mk "Codice di accesso" "Ecco il tuo codice" "Inseriscilo sul sito per entrare nel tuo account Nettuno Gold." "$CODE" "$SAFE" > codice-accesso.html
mk "Cambio email" "Conferma la nuova email" "Inserisci questo codice sul sito per usare <span style=\"color:#f5f2ea;\">{{ .NewEmail }}</span> come nuova email del tuo account." "$CODE" "Se non hai chiesto tu di cambiare email, ignora questo messaggio." > cambio-email.html
mk "Verifica" "Il tuo codice di verifica" "Inseriscilo sul sito per confermare l&#39;operazione." "$CODE" "$SAFE" > verifica.html
mk "Invito" "Sei stato invitato" "Hai ricevuto un invito a creare il tuo account Nettuno Gold." '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#d4af37" style="background-color:#d4af37;background-image:linear-gradient(135deg,#f0c75e,#c9a227);border-radius:999px;"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:bold;color:#17130a;text-decoration:none;">Accetta l&#39;invito</a></td></tr></table>' "Se non ti aspettavi questo invito, ignora l&#39;email." > invito.html
echo ok
