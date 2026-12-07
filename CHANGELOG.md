# Changelog

## 0.5.2
- Fix: glitch while scrolling on iPhone. The page was rebuilt every 30 seconds and every time Safari's address bar changed height, and app icons were reloaded. Now it is rebuilt only when something changed, never while you are scrolling, and icons are not lazy-loaded.

## 0.5.1
- Fix: pressing ✎ (edit layout) showed the default layout instead of your saved one, and **Done** saved it over yours.

## 0.5
- **Time zone** of your choice in the setup (it was always Italian time). Calendar events in other time zones are converted correctly.
- **Safer first setup**: until it is saved, it opens only from your home network or Tailscale.
- **Login protection**: after 5 wrong passwords, that address is blocked for 10 minutes.
- **Lighter on small servers**: the page stops asking for data while it is in the background; fonts and images stay in the browser cache, page files are not downloaded again if unchanged.
- **Check interval** for services can be set (15–600 seconds, default 30).
- **Health check**: `/health` address and Docker `HEALTHCHECK`.
- **Version tags** for the Docker image (e.g. `0.5.0` and `0.5`), to go back to a previous version.
- **New version notice** in the ⚙ gear (reads only the version list on GitHub; `"check_updates": false` turns it off).
- Telegram and Hetzner connections now verify the certificate.

## 0.4.1
- TrueNAS alerts: HTML tags removed and long texts cut at a word; the "deprecated REST API" alert is translated and shown as a notice.

## 0.4
- **Pi-hole** (v5 and v6) in the ads widget, alone or together with AdGuard Home.
- **Proxmox VE** widget: nodes (CPU, RAM, disk) and VMs/containers.
- **Home Assistant** widget: the entities you pick, or a summary (lights on, people at home).
- **Custom widgets**: show values from any address that answers in JSON; **Test** lists the available paths.

## 0.3
- Config files are now `config/settings.json` and `config/secrets.json` with English keys (old `impostazioni.json` / `segreti.json` are still read and converted on the next save).
- English is the default language; the browser language is used on first run.
- Ready-made Docker image on GitHub Container Registry (amd64, arm64, armv7).
- CONTRIBUTING guide.

## 0.2
- Interface in English and Italian.
- Setup in the browser (4 steps, Test button for every service, ⚙ gear to change it later).

## 0.1
- First public release.
