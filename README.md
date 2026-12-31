<div align="center">

<img src="static/icona.png" width="88" alt="">

# Hommet

**The homescreen that tells you, in plain words, whether everything at home is fine.**<br>
Services, NAS, backups, ad blocking, devices, calendar, documents and news on one page.

[![Release](https://img.shields.io/github/v/release/Leomet9uno/Hommet?label=release&color=F07A62)](https://github.com/Leomet9uno/Hommet/releases)
[![MIT license](https://img.shields.io/badge/license-MIT-4FB083)](LICENSE)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-buy_me_a_coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)

🇮🇹 [Leggi in italiano](README.it.md)

[![Hommet in action: click for the video](docs/promo-en.webp)](docs/promo-en.mp4)

[▶ Watch the video (40 seconds)](docs/promo-en.mp4) · [Install with one command](#install-docker)

</div>

## Why Hommet

- **Plain words, not cryptic charts**: "All is well" or "Immich is down", with the reason.
- **Fits on one screen** on a desktop monitor (no scrolling), with a dedicated phone layout.
- **Tiny**: a single Python file with **no dependencies**, ~30 MB of RAM. Runs happily on a Raspberry Pi 3.
- **English and Italian**, your choice.
- **Only shows what you use**: widgets for services you haven't configured simply don't appear.
- **Edit mode**: drag, resize and hide widgets right on the page.
- **Restart stuck apps**: press and hold a button (or let Hommet do it automatically) to restart a TrueNAS app that stopped responding.
- **Setup in the browser**: a 4-step wizard with a **Test** button for every service; change anything later from the ⚙ gear.
- **Optional page password.**
- **Faults come first**: in the Classic theme a widget with a problem lights up and moves to the top. Tap a widget to open it with all the details.
- **Names the cause, not just the symptoms**: when several apps go down together, it checks the machine they run on and says "it's probably the NAS".
- **Space forecast**: "at the current pace it fills up in 14 months", for the NAS and Hetzner (after 7 days of measurements).

## Four looks

Switch at any time with the ◐ button or from the ⚙ gear. Same information, four different characters.

<table>
<tr><td width="50%" valign="top"><img src="docs/theme-classic.png" alt="Theme: Classic"><br><b>Classic</b><br>Dark and complete: everything on one screen. A fault lights up and moves to the top.</td><td width="50%" valign="top"><img src="docs/theme-journal.png" alt="Theme: Journal"><br><b>Journal</b><br>Light paper and front-page headlines, with a ticker of the latest from home.</td></tr>
<tr><td width="50%" valign="top"><img src="docs/theme-breath.png" alt="Theme: Breath"><br><b>Breath</b><br>A circle that breathes slowly when all is well. The rest is in the chips.</td><td width="50%" valign="top"><img src="docs/theme-control.png" alt="Theme: Control room"><br><b>Control room</b><br>One light behind the page: green, amber or red. Tap a card and it opens full screen.</td></tr>
</table>

Each one has its own phone layout:

![The four looks on a phone](docs/phones.png)

## Widgets

| Widget | Source | What you see |
|---|---|---|
| Status | all of the below | One-line verdict + services, backups, ad blocking |
| Ads blocked | AdGuard Home and/or Pi-hole v5/v6 (one or more) | Blocked requests in 24 h, hourly chart, top blocked domains |
| Services | Uptime Kuma (status page) | 24-hour history for each monitor |
| NAS | TrueNAS (25.04+) + Scrutiny | Used space, disk temperatures, alerts (translated) |
| Backups | TrueNAS Cloud Sync tasks (+ Hetzner Storage Box) | Last runs, history, cloud space used |
| Devices | ping, Wake-on-LAN, health agent | Online/offline, power on your PC, Raspberry Pi temperature/RAM/SD |
| Activity | Hommet itself | What happened recently |
| Appointments | any calendar with an iCal link (Google, Apple, Outlook…) | Upcoming events |
| Documents | Paperless-ngx | Latest documents with tags |
| News | any RSS/Atom feed | Latest articles with images |
| Proxmox | Proxmox VE (API token) | CPU/RAM/disk of each node, VMs and containers running or off |
| Home Assistant | Home Assistant (long-lived token) | The sensors and states you pick, or lights on and people at home |
| Custom widgets | **any address that answers in JSON** | The values you pick, with your labels and units |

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

`--network host` is needed for ping and Wake-on-LAN. The default port is 8080 (change it with `-e PORT=…`). The image has a built-in health check (`/health`): `docker ps` shows *healthy*, and you can point an Uptime Kuma monitor at `http://<server>:8080/health`.

Then open `http://<your-server-ip>:8080`. The first time, Hommet greets you with a short setup:

1. **Welcome**: your name, your home's name, a page password, the language, your time zone and how often services are checked.
2. **Services**: turn on the ones you use, fill in address and key, press **Test**.
3. **Apps and devices**: your shortcuts (icons from [dashboardicons.com](https://dashboardicons.com)) and the devices to ping or power on.
4. **Summary**: save, and Hommet restarts with your settings.

![Setup, step 1](docs/setup-1.png)

## Configuration

Everything you set in the browser is stored in the `config` folder:

- **`settings.json`**: settings (no secrets).
- **`secrets.json`**: passwords, API keys and calendar links. It is only readable by its owner, and Hommet **never sends secrets back to the browser**: saved keys show as "••••••".

You can still edit these files by hand if you prefer (see `config/settings.example.json` and `config/secrets.example.json`), then restart Hommet.

### Backup and restore

In ⚙, step 1, **Download backup** saves one file with settings, widget layout and space measurements. Passwords, keys, calendar links and the SSH key are left out unless you tick **Also include passwords and keys**: then they are encrypted with a password you choose (the page password is asked too). Without that password they can't be recovered.

To restore, press **Restore from file**, in ⚙ or on the first page of a freshly installed Hommet. The previous settings stay in `config/*.before-restore.json`. The addresses of your services are readable in the file: don't publish it.

### Where to find the keys

<details>
<summary>Show how, service by service</summary>

- **Page password**: set it in step 1 (or use the `HOMMET_PASSWORD` environment variable). Strongly recommended.
- **TrueNAS**: create a dedicated user with the *Read-Only Administrator* role (plus *Apps write* if you want restart), then *API Keys → Add*. Use `https://`: TrueNAS revokes keys used over plain http.
- **Paperless-ngx**: *My profile → API auth token*.
- **AdGuard Home**: the username and password you use to log in.
- **Calendar**: Google Calendar → calendar settings → *Secret address in iCal format*. Apple and Outlook have a similar "publish/share" link.
- **Hetzner Storage Box**: Hetzner Console → your project → *Security → API tokens* → **Read** permission.
- **Pi-hole**: v6 → an *app password* (Settings → Web interface / API); v5 → the API token (Settings → API).
- **Proxmox VE**: *Datacenter → Permissions → API Tokens*, create a token and give it the **PVEAuditor** role on `/`; paste it as `user@realm!name=secret`.
- **Home Assistant**: your profile → *Security → Long-lived access tokens*. Entities are ids like `sensor.living_room_temperature`.
- **Telegram** (optional, restart notifications): bot token from @BotFather and your chat id.

</details>

### Custom widgets (any JSON)

If a service isn't supported yet, you can still show it: turn on **Custom widget**, paste an address that answers in JSON (many self-hosted apps have one) and press **Test** with no fields. Hommet lists the available paths, for example:

```
connected · available paths: station (garden), data.0.temp (18.4), data.0.hum (62), battery (87)
```

Add a field for each value you want: a label, the path (`data.0.temp`) and an optional unit (`°C`). The first field becomes the big number. If the address needs a key, set the header name (default `Authorization`) and its value (e.g. `Bearer abc123`): the value is stored with the other secrets.

Want a widget for everyone? Open an issue with the service's API and an example response.

### Health of a second Raspberry Pi

`extra/salute.py` is a tiny agent (no dependencies, ~8 MB RAM) that reports temperature, RAM, disk and power status on port 9101. Copy it to the other device and install it as a service:

```bash
sudo mkdir -p /opt/salute && sudo cp salute.py /opt/salute/
sudo cp salute.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now salute
```

Then, in ⚙ → Apps and devices, set that device's **Health agent** to `http://<device-ip>:9101/`.

### Shutting down a PC

<details>
<summary>Show the steps for Windows and Linux</summary>

Hommet can shut down a computer over SSH, with its own key (no password stored). In the ⚙ setup, step 3, fill in **SSH user** for the device: Hommet then shows its public key. A **Shut down** button appears next to the device when it is online (tap twice to confirm).

**Windows 10/11** (once):
1. Settings → System → Optional features → Add a feature → **OpenSSH Server** → Install.
2. Open **PowerShell as administrator** and run:
   ```powershell
   Start-Service sshd; Set-Service sshd -StartupType Automatic
   ```
3. Still in that PowerShell, paste Hommet's key (copy it with the **Copy** button) in place of `KEY`:
   ```powershell
   Add-Content -Path C:\ProgramData\ssh\administrators_authorized_keys -Value "KEY"
   icacls C:\ProgramData\ssh\administrators_authorized_keys /inheritance:r /grant "*S-1-5-32-544:F" /grant "*S-1-5-18:F"
   ```
4. The SSH user is your Windows user name (the folder name in `C:\Users`, or type `whoami` in PowerShell: the part after `\`). The account must be an administrator.

**Linux**: add the key to `~/.ssh/authorized_keys` of the user and set the command to `sudo poweroff` (the user needs passwordless sudo for `poweroff`).

</details>

## Security

- Hommet is meant for your **home network** (or a VPN like Tailscale/WireGuard). Don't expose it directly to the internet.
- Set a **page password**: without it, anyone on your network can restart apps, wake your PC or change the settings.
- Until the first setup is saved, the setup page opens only from your home network or Tailscale (never from the internet): complete it right after installing.
- After 5 wrong passwords, logins from that address are blocked for 10 minutes.
- `secrets.json` and the `data` folder are ignored by git: never upload them.
- Give TrueNAS a **dedicated, limited user**, not your admin account.

## Access from outside home

Hommet uses plain `http` and is made for your home network, so **don't open a port on your router for it**. To use it away from home, reach your home network through a VPN. The easiest way is [Tailscale](https://tailscale.com) (free for personal use):

1. Install Tailscale on the server running Hommet and on your phone/laptop, logged in with the same account.
2. Open `http://<tailscale-ip-of-the-server>:8080` (find the IP in the Tailscale app). It works the same at home and outside.
3. Optional: turn on **MagicDNS** to use a name instead of the IP, e.g. `http://raspberrypi:8080`.

If your services are only reachable through Tailscale, install it on the Hommet server too, so Hommet can reach them. WireGuard or any other VPN works just as well.

## Updating

```bash
docker pull ghcr.io/leomet9uno/hommet:latest && docker rm -f hommet   # then run the same docker run command again
```

Your settings live in the `config` folder and are kept. The ⚙ gear tells you when a new version is out (Hommet only reads the version list on GitHub; turn it off with `"check_updates": false` in `settings.json`).

**Going back to a previous version**: every release also has its own tag, e.g. `ghcr.io/leomet9uno/hommet:0.4.1` or `:0.5`. Use it instead of `latest` in the `docker run` command.

## How it was made

Hommet is a **vibe-coded** project: the ideas, design choices and real-world testing are by [Leomet9uno](https://github.com/Leomet9uno), while the code was written together with an AI assistant ([Claude](https://claude.ai)). It started as the dashboard for my own home server and grew from there.

## Contributing

Ideas, bug reports and new widgets are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Fonts: [Montserrat](https://github.com/JulietaUla/Montserrat) and [Geist Mono](https://github.com/vercel/geist-font), [Newsreader](https://github.com/productiontype/Newsreader) and [Archivo](https://github.com/Omnibus-Type/Archivo), all under the SIL Open Font License (see `static/fonts`). Drums in the video: [VCSL](https://github.com/sgossner/VCSL), CC0. The Control room theme includes React, Motion and NumberFlow, all MIT (see `static/sala-licenze.txt`).

## ☕ Support the project

Hommet is free and open source. If you find it useful, you can buy me a coffee:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20Hommet-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/leomet)

