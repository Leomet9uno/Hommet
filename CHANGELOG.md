# Changelog

## 0.12.0
- **New theme: Control room** ("Sala di controllo"). One soft light behind the page tells how the home is doing: green when all is well, amber when something needs a look, red when something is down. Colour is used for nothing else.
- A big headline says it in words. The NAS sits in the middle and the other cards around it; **when something breaks, its card takes the big spot** with the button to fix it, then goes back once it is solved.
- Tap a card and it **opens full screen** with charts, details and buttons. On a phone the cards are swiped with a finger, with the app bar at the bottom.
- Restart, shut down and power on ask for a second tap, as in Journal and Breath. ✎ opens a simple list to reorder or hide cards (shared by all themes).
- Pick it in ⚙ Settings or with ◐. It is built with React, Motion and NumberFlow, and is **downloaded only when selected**: the other themes stay as light as before. With "reduce motion" on, the light and the cards stay still.

## 0.11.0
The **Classic** theme is refreshed. Journal and Breath are unchanged.
- **One status message** under the greeting ("All is well", or what is wrong and since when) instead of repeating it in three places. The green of things that work is softer, so a problem stands out.
- **Faults come first**: a widget with a problem gets a glowing border and moves to the top (on the phone, above the apps), then goes back to its place once solved. Your layout is not changed.
- **Widgets open**: tap one to see it full screen with all the details and the button to open the service. Esc, ✕ or a click outside closes it.
- **Press and hold** to restart an app or shut down a device: letting go early does nothing. From the keyboard, Enter twice as before.
- **Rolling numbers** when a value changes.
- **Activity** gets narrower on wide screens on quiet days (only successful backups in the last 24 hours) and leaves the room to its neighbours.
- New default layout for Classic, with the NAS first. If you have already arranged your widgets, your order stays: for the new one use ✎ → Reset.
- Animations are off with the system's "reduce motion".

## 0.10.0
- **Backup and restore** in ⚙ Settings: one file with settings, layout and space measurements. Passwords, keys, calendar links and Hommet's SSH key are left out, or included **encrypted** with a password you choose (the page password is asked too). Restore it from ⚙ or from the first setup page of a new Hommet; if keys are missing it lists which ones to type in again.
- **Plain-words diagnosis**: when several services go down together, Hommet checks the machine they run on and says "It's probably the NAS" (off, just restarted, or on but with its apps down) or "your home network", instead of listing separate problems. In all three themes.
- **Space forecast**: "At the current pace it fills up in 14 months", for the NAS and the Hetzner Storage Box. Hommet starts measuring from this version: the first estimate appears after 7 days, and is marked as early for the first 30.
- **Automatic restart** no longer wastes its attempts while the NAS itself is unreachable.

## 0.9.3
- **Version on the home page**: a small number next to the name, in all three themes. No need to open Settings to check it.
- **Settings no longer look like the first setup**: once Hommet is configured, ⚙ opens on "Your settings" with **Save** on every step, so there is no need to go through all four.

## 0.9.2
Check-up of the whole code: fixes and cleanup, no change to how the themes look.
- **No more false "all good"**: when every AdGuard/Pi-hole is down the page now says so (it kept showing them as active); when Uptime Kuma itself stops answering, the greeting says it can't tell how the services are.
- **"Data from … ago" is right**: it always said "less than a minute"; the Backup widget now also says when its data is old.
- **App restart**: an app named "Immich" no longer matches the monitor "Immich ML" when an exact match exists.
- **Settings**: an app or device without a name, or an empty "days"/"minutes" field, no longer breaks the page or a widget. Adding a server after removing one no longer overwrites another server's password; keys of removed servers and widgets are deleted.
- **Calendar**: `webcal://` links (Apple, Outlook) work; appointments moved into the shown days appear; long-running weekly events no longer vanish. Certificates are verified for Google, Apple and Outlook.
- **Login** is no longer confused by cookies of other services on the same address. News links can only be web addresses.
- **Phone**: automatic refresh no longer stops after an interrupted touch. Abandoned connections are closed.
- Logs: one line per outage instead of one a minute. Removed unused code and styles.

## 0.9.1
- **Animations for Classic**: widgets enter one after another on open, AdGuard bars grow from the bottom, the NAS dot pulses gently (faster and coral when unreachable), a soft light follows the pointer on widgets, app icons lift on hover.
- **Animations for Journal**: the headline appears like spreading ink, the rules are drawn left to right, columns appear as you scroll.
- **"Latest" ticker** in Journal: a strip under the masthead scrolls the latest activity (backups, services down or back); pauses on hover.
- All off with the system's "reduce motion".

## 0.9
- **New "Breath" theme**: a ring in the middle that breathes slowly when all is well, faster and amber/coral when something needs attention. Around it, chips with the key numbers (tap one to jump to its widget), then an app dock and glass widgets.
- **Animations** (Breath theme): moving aurora background, intro where things rise one after another, widgets that appear as you scroll (modern browsers), a light that follows the pointer on widgets, Mac-style dock magnification. All off with the system's "reduce motion".
- ◐ now cycles Classic → Journal → Breath; also in ⚙ Settings → Theme (`"theme": "breath"`).

## 0.8.1
- **Theme button** (◐) at the top, next to ✎: switches between Classic and Journal right away, no restart and no trip to Settings.

## 0.8
- **New "Journal" theme**: the home as a newspaper front page. Light paper, a serif headline that sums up the home ("A quiet night.", "Immich is down."), the widgets as columns separated by rules. Works on PC and phone; on a big screen the page scrolls like a newspaper instead of fitting one screen.
- Pick it in ⚙ Settings → general → **Theme** (Classic / Journal). Classic stays the default, nothing changes until you choose. New `settings.json` key: `"theme": "classic"` or `"journal"`.
- Bundled font: Newsreader (SIL Open Font License).

## 0.7.1
- **App restart is reliable**: Hommet waits for TrueNAS to finish and shows the real error if it fails; a stopped or crashed app is started instead of redeployed.
- **Automatic restart retries**: up to 3 attempts per outage with growing waits (e.g. 5, then +10, then +20 minutes), so a NAS reboot no longer uses up the only attempt while apps are still starting. An app that is already starting is left alone.

## 0.7
- **Shut down a PC** from the Devices widget, over SSH with Hommet's own key (no password stored). Set the SSH user in setup step 3 and copy the key shown there; see README.

## 0.6.1
- Edit mode shows the real sizes (S/M/L); rows are filled only in the normal view.
- Edit mode: the buttons sit on the right of the widget title, so the content is no longer pushed down and cut.

## 0.6
- **No holes in the grid**: every row is filled, the free space goes to the widgets of that row.
- **Shorter last row** when it has only light widgets (calendar, custom, Home Assistant).
- **Edit buttons below the widget title**, so they no longer cover it.
- **Top blocked sites readable**: in the small ads widget the list gets its own line; when space is short the start of the name is cut, not the meaningful end.
- **Apps column**: more icons per row when there's room.
- **Same arrow → on every widget** that opens a service (the whole widget is the link).
- **Mild TrueNAS notices** (e.g. update available) only in the NAS widget, not repeated in the greeting.
- **Small animation** when a big number changes (off with "reduce motion").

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
