# Hommet

**A beautiful, lightweight homescreen for your home lab.** One page that tells you, in plain words, whether everything at home is fine: services, NAS, backups, ad blocking, devices, calendar, documents and news.

🇮🇹 [Leggi in italiano](README.it.md)

![Hommet on a desktop screen](docs/screenshot.png)

> ⚠️ **Early version (0.1).** The interface is currently in **Italian**; the English interface and a setup page in the browser are coming next. Configuration is done with two small JSON files (explained below).

## Why Hommet

- **Plain words, not cryptic charts**: "Everything works" or "1 thing to check", with the reason.
- **Fits on one screen** on a desktop monitor (no scrolling), with a dedicated phone layout.
- **Tiny**: a single Python file with **no dependencies**, ~30 MB of RAM. Runs happily on a Raspberry Pi 3.
- **Only shows what you use**: widgets for services you haven't configured simply don't appear.
- **Edit mode**: drag, resize and hide widgets right on the page.
- **Restart stuck apps**: one click (or automatically) restarts a TrueNAS app that stopped responding.
- **Optional page password.**

## Widgets

| Widget | Source | What you see |
|---|---|---|
| Status | all of the below | One-line verdict + services, backups, ad blocking |
| Ads blocked | AdGuard Home (one or more) | Blocked requests in 24 h, hourly chart, top blocked domains |
| Services | Uptime Kuma (status page) | 24-hour history for each monitor |
| NAS | TrueNAS (25.04+) + Scrutiny | Used space, disk temperatures, alerts (translated) |
| Backups | TrueNAS Cloud Sync tasks (+ Hetzner Storage Box) | Last runs, history, cloud space used |
| Devices | ping, Wake-on-LAN, health agent | Online/offline, power on your PC, Raspberry Pi temperature/RAM/SD |
| Activity | Hommet itself | What happened recently |
| Appointments | any calendar with an iCal link (Google, Apple, Outlook…) | Upcoming events |
| Documents | Paperless-ngx | Latest documents with tags |
| News | any RSS/Atom feed | Latest articles with images |

App icons come from the excellent [homarr-labs/dashboard-icons](https://github.com/homarr-labs/dashboard-icons).

## Install (Docker)

You need a machine on your home network that is always on (a Raspberry Pi is perfect) with Docker installed.

**1. Download Hommet** (green **Code** button → **Download ZIP**, or `git clone`) and open the folder.

**2. Create your settings** by copying the two example files:

```bash
cp config/impostazioni.esempio.json config/impostazioni.json
cp config/segreti.esempio.json config/segreti.json
chmod 600 config/segreti.json
```

Edit them with your own addresses and keys (see [Configuration](#configuration)). Delete the sections of services you don't use.

**3. Start it:**

```bash
docker compose up -d --build
```

**4. Open** `http://<your-server-ip>:8080`.

Without Docker: `python3 server.py` (Python 3.10+) also works.

## Configuration

Two files in the `config` folder:

- **`impostazioni.json`** (settings, no secrets): your name, app groups and links, service addresses, RSS feeds, devices.
- **`segreti.json`** (secrets, keep private): API keys, passwords, calendar links.

Keys are in Italian. The most important ones:

| Key | Meaning |
|---|---|
| `nome`, `persona` | Name of your home (top left) and your name (greeting) |
| `app` | Groups of app icons: `nome` (name), `url`, `icona` ([icon name](https://dashboardicons.com)), `monitor` (Uptime Kuma monitor to link), `truenas` (TrueNAS app name, enables restart) |
| `uptime_kuma` | `url` and `pagina` (slug of a **status page** containing your monitors) |
| `adguard` | List of AdGuard Home instances: `nome`, `url`, and the names of the secret keys holding user/password |
| `truenas` | `url` (use `https://`) and `pool` (empty = first pool) |
| `riavvio_automatico` | `attivo` (true/false) and `minuti`: restart a TrueNAS app after N minutes down |
| `scrutiny`, `paperless` | `url` |
| `calendario` | `giorni` (days ahead) and `link` (opens your calendar) |
| `rss`, `rss_titolo` | Feeds (`nome`, `url`) and widget title |
| `rete.broadcast` | Broadcast address for Wake-on-LAN (e.g. `192.168.1.255`) |
| `dispositivi` | Devices: `nome`, `ip`, `mac` (enables power on), `questo: true` for the server running Hommet, `salute` (address of a health agent) |
| `hetzner` | Optional: `nome` of your Storage Box |

### Where to find the keys

- **Page password**: `password_pagina` in `segreti.json`, or the `HOMMET_PASSWORD` environment variable. Strongly recommended.
- **TrueNAS**: create a dedicated user with the *Read-Only Administrator* role (plus *Apps write* if you want restart), then *API Keys → Add*. Use `https://`: TrueNAS revokes keys used over plain http.
- **Paperless-ngx**: *My profile → API auth token*.
- **AdGuard Home**: the username and password you use to log in.
- **Calendar**: Google Calendar → calendar settings → *Secret address in iCal format*. Apple and Outlook have a similar "publish/share" link.
- **Hetzner Storage Box**: Hetzner Console → your project → *Security → API tokens* → **Read** permission.
- **Telegram** (optional, restart notifications): bot token from @BotFather and your chat id.

### Health of a second Raspberry Pi

`extra/salute.py` is a tiny agent (no dependencies, ~8 MB RAM) that reports temperature, RAM, disk and power status on port 9101. Copy it to the other device and install it as a service:

```bash
sudo mkdir -p /opt/salute && sudo cp salute.py /opt/salute/
sudo cp salute.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now salute
```

Then add `"salute": "http://<device-ip>:9101/"` to that device in `impostazioni.json`.

## Security

- Hommet is meant for your **home network** (or a VPN like Tailscale/WireGuard). Don't expose it directly to the internet.
- Set a **page password**: without it, anyone on your network can restart apps or wake your PC.
- `segreti.json` and the `data` folder are ignored by git: never upload them.
- Give TrueNAS a **dedicated, limited user**, not your admin account.

## Contributing

Ideas, bug reports and new widgets are welcome: open an issue or a pull request. Each data source is a small `collect_*` function in `server.py` and a `render*` function in `static/app.js`.

## License

[MIT](LICENSE). Fonts: [Montserrat](https://github.com/JulietaUla/Montserrat) and [Geist Mono](https://github.com/vercel/geist-font), both under the SIL Open Font License (see `static/fonts`).
