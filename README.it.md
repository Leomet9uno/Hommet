# Hommet

**Una homescreen bella e leggera per la tua rete di casa.** Una sola pagina che ti dice, a parole, se a casa va tutto bene: servizi, NAS, backup, blocco pubblicità, dispositivi, calendario, documenti e notizie.

🇬🇧 [Read in English](README.md)

![Hommet su uno schermo da PC](docs/screenshot.it.png)

Disponibile in **italiano** e **inglese**. Si configura tutto **dal browser**: nessun file da modificare.

## Perché Hommet

- **Frasi chiare, niente grafici misteriosi**: "Tutto funziona" oppure "1 cosa da controllare", con il motivo.
- **Sta tutto in una schermata** sul monitor del PC (senza scorrere), con una versione apposta per il telefono.
- **Leggerissimo**: un solo file Python **senza dipendenze**, circa 30 MB di RAM. Gira tranquillo su un Raspberry Pi 3.
- **Mostra solo quello che usi**: i widget dei servizi non configurati non compaiono.
- **Modalità Modifica**: trascina, ridimensiona e nascondi i widget direttamente dalla pagina.
- **Riavvia le app bloccate**: con un clic (o in automatico) riavvia un'app di TrueNAS che non risponde.
- **Configurazione dal browser**: 4 passi guidati con il pulsante **Prova** per ogni servizio; poi cambi tutto quando vuoi dall'ingranaggio ⚙.
- **Password della pagina** facoltativa.

## Widget

| Widget | Da dove prende i dati | Cosa vedi |
|---|---|---|
| Stato | tutti quelli sotto | Verdetto in una riga + servizi, backup, blocco pubblicità |
| Pubblicità bloccate | AdGuard Home (uno o più) | Richieste bloccate in 24 ore, grafico per ora, siti più bloccati |
| Servizi | Uptime Kuma (pagina di stato) | Storico di 24 ore per ogni monitor |
| NAS | TrueNAS (25.04 o più recente) + Scrutiny | Spazio usato, temperature dei dischi, allarmi (tradotti) |
| Backup | attività Cloud Sync di TrueNAS (+ Hetzner Storage Box) | Ultime esecuzioni, storico, spazio usato nel cloud |
| Dispositivi | ping, Wake-on-LAN, agente "salute" | Acceso/spento, accensione del PC, temperatura/RAM/SD dei Raspberry |
| Attività | Hommet stesso | Cosa è successo di recente |
| Appuntamenti | qualsiasi calendario con link iCal (Google, Apple, Outlook…) | Prossimi impegni |
| Documenti | Paperless-ngx | Ultimi documenti con le etichette |
| Notizie | qualsiasi feed RSS/Atom | Ultimi articoli con immagine |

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

`--network host` serve per il ping e il Wake-on-LAN. La porta predefinita è 8080 (si cambia con `-e PORT=…`).

Poi apri `http://<ip-del-server>:8080`. La prima volta Hommet ti accoglie con una breve configurazione:

1. **Benvenuto**: il tuo nome, il nome della casa, la password della pagina e la lingua.
2. **Servizi**: accendi quelli che usi, inserisci indirizzo e chiave, premi **Prova**.
3. **App e dispositivi**: le tue scorciatoie (icone da [dashboardicons.com](https://dashboardicons.com)) e i dispositivi da controllare o accendere.
4. **Riepilogo**: salvi e Hommet si riavvia con le tue impostazioni.

![Configurazione, passo 1](docs/setup-1.png)

## Configurazione

Tutto quello che imposti dal browser viene salvato nella cartella `config`:

- **`settings.json`**: le impostazioni (niente segreti).
- **`secrets.json`**: password, chiavi API e link dei calendari. Lo può leggere solo il proprietario, e Hommet **non rimanda mai i segreti al browser**: le chiavi salvate compaiono come "••••••".

Se preferisci puoi ancora modificare questi file a mano (trovi un esempio in `config/settings.example.json` e `config/secrets.example.json`) e poi riavviare Hommet.

### Dove trovare le chiavi

- **Password della pagina**: la imposti nel passo 1 (oppure con la variabile `HOMMET_PASSWORD`). Fortemente consigliata.
- **TrueNAS**: crea un utente apposta con il ruolo *Read-Only Administrator* (più *Scrittura app* se vuoi il riavvio), poi *Chiavi API → Aggiungi*. Usa `https://`: TrueNAS revoca le chiavi usate in http.
- **Paperless-ngx**: *Il mio profilo → Token di autenticazione API*.
- **AdGuard Home**: utente e password con cui entri.
- **Calendario**: Google Calendar → impostazioni del calendario → *Indirizzo segreto in formato iCal*. Apple e Outlook hanno un link "pubblica/condividi" simile.
- **Hetzner Storage Box**: Hetzner Console → il tuo progetto → *Sicurezza → Token API* → permesso **Lettura**.
- **Telegram** (facoltativo, avvisi di riavvio): token del bot da @BotFather e il tuo chat id.

### Salute di un secondo Raspberry Pi

`extra/salute.py` è un agente minuscolo (senza dipendenze, circa 8 MB di RAM) che comunica temperatura, RAM, disco e alimentazione sulla porta 9101. Copialo sull'altro dispositivo e installalo come servizio:

```bash
sudo mkdir -p /opt/salute && sudo cp salute.py /opt/salute/
sudo cp salute.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now salute
```

## ☕ Supporta il progetto

Hommet è gratuito e open source. Se ti è utile, puoi offrirmi un caffè:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Supporta%20Hommet-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)

Poi, in ⚙ → App e dispositivi, scrivi in **Agente salute** di quel dispositivo `http://<ip-del-dispositivo>:9101/`.

## Sicurezza

- Hommet è pensato per la **rete di casa** (o una VPN come Tailscale/WireGuard). Non esporlo direttamente su internet.
- Imposta una **password della pagina**: senza, chiunque sia nella tua rete può riavviare le app, accendere il PC o cambiare le impostazioni.
- Finché non salvi la prima configurazione, la pagina di configurazione è aperta a chiunque sia nella tua rete: completala subito dopo l'installazione.
- `secrets.json` e la cartella `data` sono esclusi da git: non caricarli mai.
- Per TrueNAS usa un **utente dedicato con permessi limitati**, non l'amministratore.

## Aggiornare

```bash
docker pull ghcr.io/leomet9uno/hommet:latest && docker rm -f hommet   # poi rilancia lo stesso comando docker run
```

Le impostazioni stanno nella cartella `config` e restano.

## Come è nato

Hommet è un progetto fatto in **vibe coding**: idee, scelte di design e prove sul campo sono di [Leomet9uno](https://github.com/Leomet9uno), mentre il codice è stato scritto insieme a un assistente IA ([Claude](https://claude.ai)). È nato come pagina per il mio server di casa ed è cresciuto da lì.

## Contribuire

Idee, segnalazioni e nuovi widget sono benvenuti: vedi [CONTRIBUTING.md](CONTRIBUTING.md) (in inglese).

## Licenza

[MIT](LICENSE). Caratteri: [Montserrat](https://github.com/JulietaUla/Montserrat) e [Geist Mono](https://github.com/vercel/geist-font), entrambi con licenza SIL Open Font License (vedi `static/fonts`).
