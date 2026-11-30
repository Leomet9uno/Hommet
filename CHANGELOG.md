# Changelog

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
