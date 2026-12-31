# Contributing to Hommet

Thanks for your interest! Hommet is meant to stay **small, dependency-free and easy to run on a Raspberry Pi**.

## Running locally

```bash
git clone https://github.com/Leomet9uno/Hommet.git && cd Hommet
CONFIG_DIR=./config DATA_DIR=./data PORT=8080 python3 server.py
```

Open http://localhost:8080 and complete the setup. No build step: edit the files and reload the page (the Control room theme is the only exception, see below).

## How it is organised

| File | What it does |
|---|---|
| `server.py` | Python standard library only. Background `collect_*` functions poll each service and store the result with `set_source()`; `build_payload()` serves it at `/api/dati`. Also: setup API (`/api/config`, `/api/prova`), login, Wake-on-LAN, TrueNAS app restart. |
| `static/app.js` | Renders the dashboard. Each widget is a `render*` function; `T("italiano", "English")` returns the text in the current language. |
| `static/classico.js`, `static/classico.css` | Classic theme: status message, faults first, widgets that open, rolling numbers, press and hold. Styles all live under `.t-classic`. |
| `static/setup.js` | The 4-step setup page. |
| `static/style.css` | All styles (dark theme, Montserrat + Geist Mono). |
| `sala/` | Source of the Control room theme (React). Its build is `static/sala.js`, loaded only when that theme is selected. |
| `extra/salute.py` | Optional tiny health agent for a second device. |

Internal variable names and some comments are in Italian (the project started as a personal Italian homescreen). Config files use English keys; `KEYS_IT_EN` in `server.py` maps them.

## Adding a widget for a new service

1. **Server**: add `collect_myservice()` that reads its settings from `CFG`, its keys with `secret("…")`, and calls `set_source("myservice", {...})`. Register it in `JOBS` with a refresh interval, and add it to `active_widgets()` so the widget only shows when configured.
2. **Setup**: add a test in `test_service()` and a card in `SERVICES` / `serviceBody()` in `static/setup.js`.
3. **Page**: add `renderMyservice()` in `static/app.js`, register it in `WIDGETS` and `BASE_LAYOUT`. Use `T(it, en)` for every text.
4. Keep it light: one request every minute or less, timeouts on every call, never send secrets to the browser.

## The Control room theme

It lives in `sala/src` and reuses the helpers of `static/app.js` (`T`, `src`, `heroParts`…). After a change, rebuild and commit `static/sala.js` too, so nobody needs Node to run Hommet:

```bash
cd sala && npm ci && npm run build
```

`model.js` turns the data into what each card shows, `place.js` decides where cards sit, `body.jsx` draws them, `curve.js` holds every easing curve. A new widget needs an entry in `model.js`. Styles are in `static/sala.css`.

## Pull requests

- One feature per pull request, with a screenshot if it changes the page.
- Test on a narrow (phone) and a wide screen.
- Never include real addresses, keys or personal data in examples or screenshots.
