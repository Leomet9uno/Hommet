# Hommet

**Una homescreen bella e leggera per la tua rete di casa.** Una sola pagina che ti dice, a parole, se a casa va tutto bene: servizi, NAS, backup, blocco pubblicità, dispositivi, calendario, documenti e notizie.

🇬🇧 [Read in English](README.md)

![Hommet su uno schermo da PC](docs/screenshot.png)

> ⚠️ **Versione iniziale (0.1).** L'interfaccia per ora è in **italiano**; l'interfaccia in inglese e una pagina di configurazione nel browser arriveranno presto. Per ora si configura con due piccoli file JSON (spiegati sotto).

## Perché Hommet

- **Frasi chiare, niente grafici misteriosi**: "Tutto funziona" oppure "1 cosa da controllare", con il motivo.
- **Sta tutto in una schermata** sul monitor del PC (senza scorrere), con una versione apposta per il telefono.
- **Leggerissimo**: un solo file Python **senza dipendenze**, circa 30 MB di RAM. Gira tranquillo su un Raspberry Pi 3.
- **Mostra solo quello che usi**: i widget dei servizi non configurati non compaiono.
- **Modalità Modifica**: trascina, ridimensiona e nascondi i widget direttamente dalla pagina.
- **Riavvia le app bloccate**: con un clic (o in automatico) riavvia un'app di TrueNAS che non risponde.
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

**1. Scarica Hommet** (pulsante verde **Code** → **Download ZIP**, oppure `git clone`) e apri la cartella.

**2. Crea le tue impostazioni** copiando i due file di esempio:

```bash
cp config/impostazioni.esempio.json config/impostazioni.json
cp config/segreti.esempio.json config/segreti.json
chmod 600 config/segreti.json
```

Modificali con i tuoi indirizzi e le tue chiavi (vedi [Configurazione](#configurazione)). Cancella le sezioni dei servizi che non usi.

**3. Avvialo:**

```bash
docker compose up -d --build
```

**4. Apri** `http://<ip-del-server>:8080`.

Senza Docker funziona anche `python3 server.py` (Python 3.10 o più recente).

## Configurazione

Due file nella cartella `config`:

- **`impostazioni.json`** (impostazioni, niente segreti): il tuo nome, i gruppi di app con i link, gli indirizzi dei servizi, i feed RSS, i dispositivi.
- **`segreti.json`** (segreti, da tenere privato): chiavi API, password, link dei calendari.

Le voci principali:

| Voce | Significato |
|---|---|
| `nome`, `persona` | Nome della casa (in alto a sinistra) e il tuo nome (nel saluto) |
| `app` | Gruppi di icone: `nome`, `url`, `icona` ([nome dell'icona](https://dashboardicons.com)), `monitor` (monitor di Uptime Kuma collegato), `truenas` (nome dell'app su TrueNAS, abilita il riavvio) |
| `uptime_kuma` | `url` e `pagina` (slug di una **pagina di stato** che contiene i tuoi monitor) |
| `adguard` | Elenco delle istanze di AdGuard Home: `nome`, `url` e i nomi delle voci segrete con utente e password |
| `truenas` | `url` (usa `https://`) e `pool` (vuoto = il primo pool) |
| `riavvio_automatico` | `attivo` (true/false) e `minuti`: riavvia un'app di TrueNAS dopo N minuti che non risponde |
| `scrutiny`, `paperless` | `url` |
| `calendario` | `giorni` (quanti giorni in avanti) e `link` (apre il tuo calendario) |
| `rss`, `rss_titolo` | Feed (`nome`, `url`) e titolo del widget |
| `rete.broadcast` | Indirizzo broadcast per il Wake-on-LAN (es. `192.168.1.255`) |
| `dispositivi` | Dispositivi: `nome`, `ip`, `mac` (abilita l'accensione), `questo: true` per il server dove gira Hommet, `salute` (indirizzo dell'agente "salute") |
| `hetzner` | Facoltativo: `nome` del tuo Storage Box |

### Dove trovare le chiavi

- **Password della pagina**: `password_pagina` in `segreti.json`, oppure la variabile `HOMMET_PASSWORD`. Fortemente consigliata.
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

Poi aggiungi `"salute": "http://<ip-del-dispositivo>:9101/"` a quel dispositivo in `impostazioni.json`.

## Sicurezza

- Hommet è pensato per la **rete di casa** (o una VPN come Tailscale/WireGuard). Non esporlo direttamente su internet.
- Imposta una **password della pagina**: senza, chiunque sia nella tua rete può riavviare le app o accendere il PC.
- `segreti.json` e la cartella `data` sono esclusi da git: non caricarli mai.
- Per TrueNAS usa un **utente dedicato con permessi limitati**, non l'amministratore.

## Contribuire

Idee, segnalazioni e nuovi widget sono benvenuti: apri una issue o una pull request. Ogni fonte di dati è una piccola funzione `collect_*` in `server.py` e una funzione `render*` in `static/app.js`.

## Licenza

[MIT](LICENSE). Caratteri: [Montserrat](https://github.com/JulietaUla/Montserrat) e [Geist Mono](https://github.com/vercel/geist-font), entrambi con licenza SIL Open Font License (vedi `static/fonts`).
