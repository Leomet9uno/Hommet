# Hommet

**A beautiful, lightweight homescreen for your home lab.** One page that tells you, in plain words, whether everything at home is fine: services, NAS, backups, ad blocking, devices, calendar, documents and news.

🇮🇹 [Leggi in italiano](README.it.md)

![Hommet on a desktop screen](docs/screenshot.png)

Available in **English** and **Italian**. Everything is set up **from the browser**: no files to edit.

## Why Hommet

- **Plain words, not cryptic charts**: "Everything works" or "1 thing to check", with the reason.
- **Fits on one screen** on a desktop monitor (no scrolling), with a dedicated phone layout.
- **Tiny**: a single Python file with **no dependencies**, ~30 MB of RAM. Runs happily on a Raspberry Pi 3.
- **Only shows what you use**: widgets for services you haven't configured simply don't appear.
- **Edit mode**: drag, resize and hide widgets right on the page.
- **Restart stuck apps**: one click (or automatically) restarts a TrueNAS app that stopped responding.
- **Setup in the browser**: a 4-step wizard with a **Test** button for every service; change anything later from the ⚙ gear.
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

**Option A – one command** (ready-made image for amd64, arm64 and armv7, e.g. Raspberry Pi):

```bash
docker run -d --name hommet --restart unless-stopped --network host \
  -v ./hommet/config:/app/config -v ./hommet/data:/app/data \
  ghcr.io/leomet9uno/hommet:latest
```

**Option B – Docker Compose**: download [`docker-compose.yml`](docker-compose.yml) and run `docker compose up -d`.

**Option C – from source**: `git clone https://github.com/Leomet9uno/Hommet.git && cd Hommet && python3 server.py` (Python 3.10+, no dependencies).

`--network host` is needed for ping and Wake-on-LAN. The default port is 8080 (change it with `-e PORT=…`).

Then open `http://<your-server-ip>:8080`. The first time, Hommet greets you with a short setup:

1. **Welcome**: your name, your home's name, a page password and the language.
2. **Services**: turn on the ones you use, fill in address and key, press **Test**.
3. **Apps and devices**: your shortcuts (icons from [dashboardicons.com](https://dashboardicons.com)) and the devices to ping or power on.
4. **Summary**: save, and Hommet restarts with your settings.

![Setup, step 1](docs/setup-1.png)
![Setup, step 2](docs/setup-2.png)

## Configuration

Everything you set in the browser is stored in the `config` folder:

- **`settings.json`**: settings (no secrets).
- **`secrets.json`**: passwords, API keys and calendar links. It is only readable by its owner, and Hommet **never sends secrets back to the browser**: saved keys show as "••••••".

You can still edit these files by hand if you prefer (see `config/settings.example.json` and `config/secrets.example.json`), then restart Hommet.

### Where to find the keys

- **Page password**: set it in step 1 (or use the `HOMMET_PASSWORD` environment variable). Strongly recommended.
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

Then, in ⚙ → Apps and devices, set that device's **Health agent** to `http://<device-ip>:9101/`.

## Security

- Hommet is meant for your **home network** (or a VPN like Tailscale/WireGuard). Don't expose it directly to the internet.
- Set a **page password**: without it, anyone on your network can restart apps, wake your PC or change the settings.
- Until the first setup is saved, the setup page is open to anyone on your network: complete it right after installing.
- `secrets.json` and the `data` folder are ignored by git: never upload them.
- Give TrueNAS a **dedicated, limited user**, not your admin account.

## Updating

```bash
docker pull ghcr.io/leomet9uno/hommet:latest && docker rm -f hommet   # then run the same docker run command again
```

Your settings live in the `config` folder and are kept.

## How it was made

Hommet is a **vibe-coded** project: the ideas, design choices and real-world testing are by [Leomet9uno](https://github.com/Leomet9uno), while the code was written together with an AI assistant ([Claude](https://claude.ai)). It started as the dashboard for my own home server and grew from there.

## Contributing

Ideas, bug reports and new widgets are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Fonts: [Montserrat](https://github.com/JulietaUla/Montserrat) and [Geist Mono](https://github.com/vercel/geist-font), both under the SIL Open Font License (see `static/fonts`).

## ☕ Support the project

Hommet is free and open source. If you find it useful, you can buy me a coffee:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20Hommet-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)

