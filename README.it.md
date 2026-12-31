<div align="center">

<img src="static/icona.png" width="88" alt="">

# Hommet

**La homescreen che ti dice, a parole, se a casa va tutto bene.**<br>
Servizi, NAS, backup, blocco pubblicità, dispositivi, calendario, documenti e notizie in una sola pagina.

[![Versione](https://img.shields.io/github/v/release/Leomet9uno/Hommet?label=versione&color=F07A62)](https://github.com/Leomet9uno/Hommet/releases)
[![Licenza MIT](https://img.shields.io/badge/licenza-MIT-4FB083)](LICENSE)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-offrimi_un_caffè-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)

🇬🇧 [Read in English](README.md)

[![Hommet in azione: tocca per il video](docs/promo-it.webp)](docs/promo-it.mp4)

[▶ Guarda il video (40 secondi)](docs/promo-it.mp4) · [Installa con un comando](#installazione-docker)

</div>

## Perché Hommet

- **Frasi chiare, niente grafici misteriosi**: "Va tutto bene" oppure "Immich non risponde", con il motivo.
- **Sta tutto in una schermata** sul monitor del PC (senza scorrere), con una versione apposta per il telefono.
- **Leggerissimo**: un solo file Python **senza dipendenze**, circa 30 MB di RAM. Gira tranquillo su un Raspberry Pi 3.
- **Italiano e inglese**, a scelta.
- **Mostra solo quello che usi**: i widget dei servizi non configurati non compaiono.
- **Modalità Modifica**: trascina, ridimensiona e nascondi i widget direttamente dalla pagina.
- **Riavvia le app bloccate**: tenendo premuto un pulsante (o in automatico) riavvia un'app di TrueNAS che non risponde.
- **Configurazione dal browser**: 4 passi guidati con il pulsante **Prova** per ogni servizio; poi cambi tutto quando vuoi dall'ingranaggio ⚙.
- **Password della pagina** facoltativa.
- **I guasti passano davanti**: nel tema Classico il riquadro con un problema si illumina e sale in cima. Tocca un riquadro per aprirlo con tutti i dettagli.
- **Dice la causa, non solo i sintomi**: se più app cadono insieme, controlla la macchina che le ospita e scrive "probabilmente è il NAS".
- **Previsioni sullo spazio**: "al ritmo attuale si riempie tra 14 mesi", per il NAS e per Hetzner (dopo 7 giorni di misure).

## Quattro stili

Si cambiano al volo con il pulsante ◐ o dall'ingranaggio ⚙. Stesse informazioni, quattro caratteri diversi.

<table>
<tr><td width="50%" valign="top"><img src="docs/theme-classic.it.png" alt="Tema Classico"><br><b>Classico</b><br>Scuro e completo: tutto in una schermata. Un guasto si illumina e sale in cima.</td><td width="50%" valign="top"><img src="docs/theme-journal.it.png" alt="Tema Giornale"><br><b>Giornale</b><br>Carta chiara e titoli da prima pagina, con la striscia delle ultime notizie di casa.</td></tr>
<tr><td width="50%" valign="top"><img src="docs/theme-breath.it.png" alt="Tema Respiro"><br><b>Respiro</b><br>Un cerchio che respira piano se va tutto bene. Il resto sta nei bollini.</td><td width="50%" valign="top"><img src="docs/theme-control.it.png" alt="Tema Sala di controllo"><br><b>Sala di controllo</b><br>Una luce dietro la pagina: verde, ambra o rossa. Tocca un riquadro e si apre a tutto schermo.</td></tr>
</table>

Ognuno ha la sua versione per il telefono:

![I quattro stili sul telefono](docs/phones.it.png)

## Widget

| Widget | Da dove prende i dati | Cosa vedi |
|---|---|---|
| Stato | tutti quelli sotto | Verdetto in una riga + servizi, backup, blocco pubblicità |
| Pubblicità bloccate | AdGuard Home e/o Pi-hole v5/v6 (uno o più) | Richieste bloccate in 24 ore, grafico per ora, siti più bloccati |
| Servizi | Uptime Kuma (pagina di stato) | Storico di 24 ore per ogni monitor |
| NAS | TrueNAS (25.04 o più recente) + Scrutiny | Spazio usato, temperature dei dischi, allarmi (tradotti) |
| Backup | attività Cloud Sync di TrueNAS (+ Hetzner Storage Box) | Ultime esecuzioni, storico, spazio usato nel cloud |
| Dispositivi | ping, Wake-on-LAN, agente "salute" | Acceso/spento, accensione del PC, temperatura/RAM/SD dei Raspberry |
| Attività | Hommet stesso | Cosa è successo di recente |
| Appuntamenti | qualsiasi calendario con link iCal (Google, Apple, Outlook…) | Prossimi impegni |
| Documenti | Paperless-ngx | Ultimi documenti con le etichette |
| Notizie | qualsiasi feed RSS/Atom | Ultimi articoli con immagine |
| Proxmox | Proxmox VE (token API) | CPU/RAM/disco di ogni nodo, VM e container accesi o spenti |
| Home Assistant | Home Assistant (token a lunga durata) | I sensori e gli stati che scegli, oppure luci accese e persone in casa |
| Widget fai da te | **qualsiasi indirizzo che risponde in JSON** | I valori che scegli, con le tue etichette e unità |

Le icone delle app arrivano dall'ottimo progetto [homarr-labs/dashboard-icons](https://github.com/homarr-labs/dashboard-icons).

## Installazione (Docker)

Ti serve un computer della rete di casa sempre acceso (un Raspberry Pi è perfetto) con Docker installato.

**Opzione A – un solo comando** (immagine pronta per amd64, arm64 e armv7, per esempio Raspberry Pi):

```bash
docker run -d --name hommet --restart unless-stopped --network host \
  -v ./hommet/config:/app/config -v ./hommet/data:/app/data \
  ghcr.io/leomet9uno/hommet:latest
```

**Opzione B – Docker Compose**: scarica [`docker-compose.yml`](docker-compose.yml) e lancia `docker compose up -d`.

**Opzione C – dal codice**: `git clone https://github.com/Leomet9uno/Hommet.git && cd Hommet && python3 server.py` (Python 3.10 o più recente, nessuna dipendenza).

`--network host` serve per il ping e il Wake-on-LAN. La porta predefinita è 8080 (si cambia con `-e PORT=…`). L'immagine ha un controllo di salute (`/health`): `docker ps` mostra *healthy*, e puoi puntare un monitor di Uptime Kuma su `http://<server>:8080/health`.

Poi apri `http://<ip-del-server>:8080`. La prima volta Hommet ti accoglie con una breve configurazione:

1. **Benvenuto**: il tuo nome, il nome della casa, la password della pagina, la lingua, il fuso orario e ogni quanto controllare i servizi.
2. **Servizi**: accendi quelli che usi, inserisci indirizzo e chiave, premi **Prova**.
3. **App e dispositivi**: le tue scorciatoie (icone da [dashboardicons.com](https://dashboardicons.com)) e i dispositivi da controllare o accendere.
4. **Riepilogo**: salvi e Hommet si riavvia con le tue impostazioni.

![Configurazione, passo 1](docs/setup-1.it.png)

## Configurazione

Tutto quello che imposti dal browser viene salvato nella cartella `config`:

- **`settings.json`**: le impostazioni (niente segreti).
- **`secrets.json`**: password, chiavi API e link dei calendari. Lo può leggere solo il proprietario, e Hommet **non rimanda mai i segreti al browser**: le chiavi salvate compaiono come "••••••".

Se preferisci puoi ancora modificare questi file a mano (trovi un esempio in `config/settings.example.json` e `config/secrets.example.json`) e poi riavviare Hommet.

### Backup e ripristino

In ⚙, passo 1, **Scarica backup** salva un solo file con impostazioni, disposizione dei widget e misure dello spazio. Password, chiavi, link dei calendari e chiave SSH restano fuori, a meno che tu non spunti **Includi anche password e chiavi**: in quel caso sono cifrate con una password scelta da te (serve anche quella della pagina). Senza quella password non si recuperano.

Per ripristinare premi **Ripristina da file**, in ⚙ o nella prima pagina di un Hommet appena installato. Le impostazioni di prima restano in `config/*.before-restore.json`. Gli indirizzi dei servizi sono leggibili nel file: non pubblicarlo.

### Dove trovare le chiavi

<details>
<summary>Mostra come, servizio per servizio</summary>

- **Password della pagina**: la imposti nel passo 1 (oppure con la variabile `HOMMET_PASSWORD`). Fortemente consigliata.
- **TrueNAS**: crea un utente apposta con il ruolo *Read-Only Administrator* (più *Scrittura app* se vuoi il riavvio), poi *Chiavi API → Aggiungi*. Usa `https://`: TrueNAS revoca le chiavi usate in http.
- **Paperless-ngx**: *Il mio profilo → Token di autenticazione API*.
- **AdGuard Home**: utente e password con cui entri.
- **Calendario**: Google Calendar → impostazioni del calendario → *Indirizzo segreto in formato iCal*. Apple e Outlook hanno un link "pubblica/condividi" simile.
- **Hetzner Storage Box**: Hetzner Console → il tuo progetto → *Sicurezza → Token API* → permesso **Lettura**.
- **Pi-hole**: v6 → una *password per app* (Impostazioni → Web interface / API); v5 → il token API (Impostazioni → API).
- **Proxmox VE**: *Datacenter → Permessi → Token API*, crea un token e dagli il ruolo **PVEAuditor** su `/`; incollalo come `utente@realm!nome=segreto`.
- **Home Assistant**: il tuo profilo → *Sicurezza → Token di accesso a lunga durata*. Le entità sono nomi come `sensor.temperatura_soggiorno`.
- **Telegram** (facoltativo, avvisi di riavvio): token del bot da @BotFather e il tuo chat id.

</details>

### Widget fai da te (qualsiasi JSON)

Se un servizio non è ancora supportato puoi mostrarlo lo stesso: accendi **Widget fai da te**, incolla un indirizzo che risponde in JSON (molte app self-hosted ne hanno uno) e premi **Prova** senza campi. Hommet ti elenca i percorsi disponibili, per esempio:

```
collegato · percorsi disponibili: station (garden), data.0.temp (18.4), data.0.hum (62), battery (87)
```

Aggiungi un campo per ogni valore che vuoi: etichetta, percorso (`data.0.temp`) e unità facoltativa (`°C`). Il primo campo diventa il numero grande. Se l'indirizzo chiede una chiave, imposta il nome dell'intestazione (di solito `Authorization`) e il suo valore (es. `Bearer abc123`): il valore viene salvato insieme agli altri segreti.

Vuoi un widget per tutti? Apri una issue con l'API del servizio e un esempio di risposta.

### Salute di un secondo Raspberry Pi

`extra/salute.py` è un agente minuscolo (senza dipendenze, circa 8 MB di RAM) che comunica temperatura, RAM, disco e alimentazione sulla porta 9101. Copialo sull'altro dispositivo e installalo come servizio:

```bash
sudo mkdir -p /opt/salute && sudo cp salute.py /opt/salute/
sudo cp salute.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now salute
```

Poi, in ⚙ → App e dispositivi, scrivi in **Agente salute** di quel dispositivo `http://<ip-del-dispositivo>:9101/`.

### Spegnere un PC

<details>
<summary>Mostra le istruzioni per Windows e Linux</summary>

Hommet può spegnere un computer via SSH, con una sua chiave (nessuna password salvata). Nella configurazione ⚙, passo 3, scrivi l'**Utente SSH** del dispositivo: Hommet ti mostra la sua chiave pubblica. Accanto al dispositivo acceso compare il pulsante **Spegni** (si tocca due volte per confermare).

**Windows 10/11** (una volta sola):
1. Impostazioni → Sistema → Funzionalità facoltative → Aggiungi una funzionalità → **Server OpenSSH** → Installa.
2. Apri **PowerShell come amministratore** e scrivi:
   ```powershell
   Start-Service sshd; Set-Service sshd -StartupType Automatic
   ```
3. Sempre in quella PowerShell, incolla la chiave di Hommet (la copi col pulsante **Copia**) al posto di `CHIAVE`:
   ```powershell
   Add-Content -Path C:\ProgramData\ssh\administrators_authorized_keys -Value "CHIAVE"
   icacls C:\ProgramData\ssh\administrators_authorized_keys /inheritance:r /grant "*S-1-5-32-544:F" /grant "*S-1-5-18:F"
   ```
4. L'utente SSH è il tuo nome utente di Windows (il nome della cartella in `C:\Users`, oppure scrivi `whoami` in PowerShell: è la parte dopo `\`). L'account deve essere amministratore.

**Linux**: aggiungi la chiave a `~/.ssh/authorized_keys` dell'utente e come comando metti `sudo poweroff` (l'utente deve poter usare `sudo poweroff` senza password).

</details>

## Sicurezza

- Hommet è pensato per la **rete di casa** (o una VPN come Tailscale/WireGuard). Non esporlo direttamente su internet.
- Imposta una **password della pagina**: senza, chiunque sia nella tua rete può riavviare le app, accendere il PC o cambiare le impostazioni.
- Finché non salvi la prima configurazione, la pagina di configurazione si apre solo dalla rete di casa o da Tailscale (mai da internet): completala subito dopo l'installazione.
- Dopo 5 password sbagliate, i tentativi da quell'indirizzo sono bloccati per 10 minuti.
- `secrets.json` e la cartella `data` sono esclusi da git: non caricarli mai.
- Per TrueNAS usa un **utente dedicato con permessi limitati**, non l'amministratore.

## Accesso da fuori casa

Hommet usa `http` semplice ed è pensato per la rete di casa, quindi **non aprire porte sul router per lui**. Per usarlo fuori casa, entra nella rete di casa con una VPN. Il modo più semplice è [Tailscale](https://tailscale.com) (gratuito per uso personale):

1. Installa Tailscale sul server dove gira Hommet e sul telefono o portatile, con lo stesso account.
2. Apri `http://<ip-tailscale-del-server>:8080` (l'IP lo trovi nell'app Tailscale). Funziona uguale in casa e fuori.
3. Facoltativo: attiva **MagicDNS** per usare un nome invece dell'IP, es. `http://raspberrypi:8080`.

Se i tuoi servizi sono raggiungibili solo tramite Tailscale, installalo anche sul server di Hommet, così Hommet riesce a raggiungerli. Vanno bene anche WireGuard o qualsiasi altra VPN.

## Aggiornare

```bash
docker pull ghcr.io/leomet9uno/hommet:latest && docker rm -f hommet   # poi rilancia lo stesso comando docker run
```

Le impostazioni stanno nella cartella `config` e restano. L'ingranaggio ⚙ ti avvisa quando esce una nuova versione (Hommet legge solo l'elenco delle versioni su GitHub; per spegnerlo metti `"check_updates": false` in `settings.json`).

**Tornare a una versione precedente**: ogni versione ha anche la sua etichetta, es. `ghcr.io/leomet9uno/hommet:0.4.1` o `:0.5`. Usala al posto di `latest` nel comando `docker run`.

## Come è nato

Hommet è un progetto fatto in **vibe coding**: idee, scelte di design e prove sul campo sono di [Leomet9uno](https://github.com/Leomet9uno), mentre il codice è stato scritto insieme a un assistente IA ([Claude](https://claude.ai)). È nato come pagina per il mio server di casa ed è cresciuto da lì.

## Contribuire

Idee, segnalazioni e nuovi widget sono benvenuti: vedi [CONTRIBUTING.md](CONTRIBUTING.md) (in inglese).

## Licenza

[MIT](LICENSE). Caratteri: [Montserrat](https://github.com/JulietaUla/Montserrat), [Geist Mono](https://github.com/vercel/geist-font), [Newsreader](https://github.com/productiontype/Newsreader) e [Archivo](https://github.com/Omnibus-Type/Archivo), tutti con licenza SIL Open Font License (vedi `static/fonts`). Percussioni del video: [VCSL](https://github.com/sgossner/VCSL), CC0. Il tema Sala di controllo include React, Motion e NumberFlow, tutti MIT (vedi `static/sala-licenze.txt`).

## ☕ Supporta il progetto

Hommet è gratuito e open source. Se ti è utile, puoi offrirmi un caffè:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Supporta%20Hommet-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)
