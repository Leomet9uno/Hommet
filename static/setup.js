"use strict";
// Hommet — configurazione dal browser / browser setup (4 passi / 4 steps)
(function () {
  let W = null; // stato della configurazione / setup state
  const Tx = (it, en) => (typeof T === "function" ? T(it, en) : it);
  const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o || {}));
  const post = (path, body) => fetch(path, { method: "POST", headers: { "X-Hommet": "1", "Content-Type": "application/json" }, body: JSON.stringify(body) });

  // servizi / services: chiave sezione, icona, titolo, descrizione
  const SERVICES = [
    { id: "truenas", icon: "truenas-scale", name: "TrueNAS", d: () => Tx("Spazio, dischi, allarmi, backup, riavvio app", "Space, disks, alerts, backups, app restart") },
    { id: "uptime_kuma", icon: "uptime-kuma", name: "Uptime Kuma", d: () => Tx("Stato dei servizi nelle 24 ore", "Service status over 24 hours") },
    { id: "adguard", icon: "adguard-home", name: "AdGuard Home", d: () => Tx("Pubblicità bloccate (anche più server)", "Blocked ads (one or more servers)") },
    { id: "scrutiny", icon: "scrutiny", name: "Scrutiny", d: () => Tx("Salute e temperatura dei dischi", "Disk health and temperature") },
    { id: "paperless", icon: "paperless-ngx", name: "Paperless-ngx", d: () => Tx("Ultimi documenti", "Latest documents") },
    { id: "calendario", icon: "google-calendar", name: () => Tx("Calendario", "Calendar"), d: () => Tx("Google, Apple, Outlook (link iCal)", "Google, Apple, Outlook (iCal link)") },
    { id: "rss", icon: "rss", name: () => Tx("Notizie (RSS)", "News (RSS)"), d: () => Tx("Qualsiasi sito con un feed", "Any site with a feed") },
    { id: "hetzner", icon: "hetzner", name: "Hetzner Storage Box", d: () => Tx("Spazio usato dal backup in cloud", "Cloud backup space used") },
    { id: "pihole", icon: "pi-hole", name: "Pi-hole", d: () => Tx("Pubblicità bloccate (v5 e v6, anche più server)", "Blocked ads (v5 and v6, one or more servers)") },
    { id: "proxmox", icon: "proxmox", name: "Proxmox VE", d: () => Tx("Nodi, VM e container", "Nodes, VMs and containers") },
    { id: "home_assistant", icon: "home-assistant", name: "Home Assistant", d: () => Tx("Sensori e stati che scegli tu", "Sensors and states you pick") },
    { id: "custom", icon: "json", name: () => Tx("Widget fai da te", "Custom widget"), d: () => Tx("Qualsiasi indirizzo che risponde in JSON", "Any address that answers in JSON") },
  ];
  const nm = s => (typeof s.name === "function" ? s.name() : s.name);

  function isOn(id) {
    const c = W.cfg;
    if (id === "calendario") return W.on.calendario;
    if (id === "hetzner") return W.on.hetzner;
    if (id === "adguard") return Array.isArray(c.adguard) && c.adguard.length > 0;
    if (id === "rss") return Array.isArray(c.rss) && c.rss.length > 0;
    if (id === "pihole" || id === "custom") return Array.isArray(c[id]) && c[id].length > 0;
    return !!(c[id] && c[id].url !== undefined);
  }
  function toggle(id) {
    const c = W.cfg, on = isOn(id);
    if (id === "calendario") { W.on.calendario = !on; if (!on && !W.cals.length) W.cals.push({ nome: Tx("Personale", "Personal"), colore: "#5B8CFF", url: "", presente: false }); return; }
    if (id === "hetzner") { W.on.hetzner = !on; return; }
    if (id === "adguard") { c.adguard = on ? [] : [newAdguard(1)]; return; }
    if (id === "rss") { c.rss = on ? [] : [{ nome: "", url: "" }]; return; }
    if (id === "pihole") { c.pihole = on ? [] : [newPihole(1)]; return; }
    if (id === "custom") { c.custom = on ? [] : [newCustom()]; return; }
    if (on) delete c[id];
    else c[id] = id === "truenas" ? { url: "https://", pool: "" } : id === "uptime_kuma" ? { url: "http://", pagina: "" }
      : id === "proxmox" ? { url: "https://" } : id === "home_assistant" ? { url: "http://", entities: [] } : { url: "http://" };
  }
  // numero libero: dopo aver tolto un server, quello nuovo non deve usare la password di un altro
  // free number: after removing a server, a new one must not reuse another one's password
  function freeNum(list, kind) { let n = 1; while (W.present[`${kind}_${n}_password`] || (list || []).some(a => a.password_segreta === `${kind}_${n}_password`)) n++; return n; }
  const newAdguard = n => ({ nome: n > 1 ? "AdGuard " + n : "AdGuard", url: "http://", utente_segreto: `adguard_${n}_username`, password_segreta: `adguard_${n}_password` });
  const newPihole = n => ({ nome: n > 1 ? "Pi-hole " + n : "Pi-hole", url: "http://", password_segreta: `pihole_${n}_password` });
  function newCustom() {
    const used = new Set((W.cfg.custom || []).map(x => x.id));
    let n = 1; while (used.has("c" + n)) n++;
    return { id: "c" + n, nome: "", url: "https://", intestazione: "Authorization", token_segreto: `custom_c${n}_token`, campi: [{ etichetta: "", percorso: "", unita: "" }] };
  }

  // ---------------------------------------------------------------- campi / fields
  const field = (label, path, val, opt = {}) => `<label class="sf${opt.wide ? " wide" : ""}"><span>${label}</span><input data-p="${path}" value="${e(val ?? "")}" ${opt.type ? `type="${opt.type}"` : ""} placeholder="${e(opt.ph || "")}" ${opt.mono ? 'class="mono"' : ""} autocomplete="off" spellcheck="false"></label>`;
  const secretField = (label, key) => {
    const has = W.present[key], v = W.sec[key];
    return `<label class="sf"><span>${label}</span><input data-s="${key}" type="password" value="${e(v || "")}" placeholder="${has ? Tx("•••••• salvata (lascia vuoto)", "•••••• saved (leave empty)") : Tx("incolla qui", "paste here")}" autocomplete="new-password"></label>`;
  };
  const res = id => { const r = W.res[id]; return r ? `<span class="${r.ok ? "ok" : r.busy ? "wait" : "ko"}">● ${e(r.msg)}</span>` : `<span class="t2"></span>`; };
  const testBtn = (id, extra = "") => `<button class="mini" data-test="${id}" ${extra}>${Tx("Prova", "Test")}</button>`;

  function serviceBody(id) {
    const c = W.cfg;
    if (id === "truenas") return `${field("URL", "truenas.url", c.truenas.url, { mono: 1, ph: "https://192.168.1.50" })}${secretField(Tx("Chiave API", "API key"), "truenas_chiave_api")}
      ${field(Tx("Pool (vuoto = il primo)", "Pool (empty = first)"), "truenas.pool", c.truenas.pool, { mono: 1 })}
      <label class="sf chk"><input type="checkbox" data-chk="riavvio" ${c.riavvio_automatico && c.riavvio_automatico.attivo ? "checked" : ""}><span>${Tx("Riavvia da solo un'app che non risponde da", "Auto-restart an app that is down for")} <input class="tiny" data-p="riavvio_automatico.minuti" value="${e((c.riavvio_automatico || {}).minuti || 5)}"> min</span></label>
      <div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "uptime_kuma") return `${field("URL", "uptime_kuma.url", c.uptime_kuma.url, { mono: 1, ph: "http://192.168.1.60:3001" })}${field(Tx("Pagina di stato (slug)", "Status page (slug)"), "uptime_kuma.pagina", c.uptime_kuma.pagina, { mono: 1, ph: "home" })}
      <div class="hint">${Tx("Crea in Uptime Kuma una pagina di stato con i monitor da mostrare.", "Create a status page in Uptime Kuma with the monitors to show.")}</div><div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "scrutiny") return `${field("URL", "scrutiny.url", c.scrutiny.url, { mono: 1, ph: "http://192.168.1.50:8080" })}<div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "paperless") return `${field("URL", "paperless.url", c.paperless.url, { mono: 1, ph: "http://192.168.1.50:8000" })}${secretField("Token API", "paperless_token")}
      ${field(Tx("Indirizzo per aprire i documenti (facoltativo)", "Address to open documents (optional)"), "paperless.url_pubblico", c.paperless.url_pubblico, { mono: 1 })}<div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "hetzner") return `${secretField(Tx("Token API (sola lettura)", "API token (read only)"), "hetzner_token")}<div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "adguard") return c.adguard.map((a, i) => `<div class="sub">${field(Tx("Nome", "Name"), `adguard.${i}.nome`, a.nome)}${field("URL", `adguard.${i}.url`, a.url, { mono: 1, ph: "http://192.168.1.60:3000" })}
      ${secretField(Tx("Utente", "Username"), a.utente_segreto)}${secretField("Password", a.password_segreta)}
      <div class="sres">${res("adguard" + i)}<span>${c.adguard.length > 1 ? `<button class="mini" data-del="adguard.${i}">✕</button>` : ""}${testBtn("adguard", `data-i="${i}"`)}</span></div></div>`).join("") +
      `<button class="mini add" data-add="adguard">+ ${Tx("Aggiungi server", "Add server")}</button>`;
    if (id === "calendario") return W.cals.map((k, i) => `<div class="sub">${field(Tx("Nome", "Name"), `cal.${i}.nome`, k.nome)}<label class="sf"><span>${Tx("Link iCal segreto", "Secret iCal link")}</span><input data-cal="${i}" type="password" value="${e(k.url)}" placeholder="${k.presente ? Tx("•••••• salvato (lascia vuoto)", "•••••• saved (leave empty)") : "https://calendar.google.com/…/basic.ics"}" autocomplete="off"></label>
      <div class="sres">${res("cal" + i)}<span><input type="color" data-calcol="${i}" value="${e(k.colore)}">${W.cals.length > 1 ? `<button class="mini" data-del="cal.${i}">✕</button>` : ""}${testBtn("calendario", `data-i="${i}"`)}</span></div></div>`).join("") +
      `${field(Tx("Giorni da mostrare", "Days ahead"), "calendario.giorni", (c.calendario || {}).giorni || 10)}${field(Tx("Link da aprire (facoltativo)", "Link to open (optional)"), "calendario.link", (c.calendario || {}).link, { ph: "https://calendar.google.com" })}
      <button class="mini add" data-add="cal">+ ${Tx("Aggiungi calendario", "Add calendar")}</button>
      <div class="hint">${Tx("Google Calendar → impostazioni del calendario → Indirizzo segreto in formato iCal.", "Google Calendar → calendar settings → Secret address in iCal format.")}</div>`;
    if (id === "pihole") return c.pihole.map((a, i) => `<div class="sub">${field(Tx("Nome", "Name"), `pihole.${i}.nome`, a.nome)}${field("URL", `pihole.${i}.url`, a.url, { mono: 1, ph: "http://192.168.1.60" })}
      ${secretField(Tx("Password (v6) o token API (v5)", "Password (v6) or API token (v5)"), a.password_segreta)}
      <div class="sres">${res("pihole" + i)}<span>${c.pihole.length > 1 ? `<button class="mini" data-del="pihole.${i}">✕</button>` : ""}${testBtn("pihole", `data-i="${i}"`)}</span></div></div>`).join("") +
      `<button class="mini add" data-add="pihole">+ ${Tx("Aggiungi server", "Add server")}</button>
      <div class="hint">${Tx("Pi-hole v6: meglio una <b>password per app</b> (Impostazioni → Web interface / API → App password).", "Pi-hole v6: an <b>app password</b> is best (Settings → Web interface / API → App password).")}</div>`;
    if (id === "proxmox") return `${field("URL", "proxmox.url", c.proxmox.url, { mono: 1, ph: "https://192.168.1.40:8006" })}${secretField(Tx("Token API", "API token"), "proxmox_token")}
      <div class="hint">${Tx("Datacenter → Permessi → Token API: crea un token (es. <span class=mono>root@pam!hommet</span>) e dagli il ruolo <b>PVEAuditor</b> su /. Incolla qui <span class=mono>utente@realm!nome=segreto</span>.", "Datacenter → Permissions → API Tokens: create a token (e.g. <span class=mono>root@pam!hommet</span>) and give it the <b>PVEAuditor</b> role on /. Paste <span class=mono>user@realm!name=secret</span> here.")}</div>
      <div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "home_assistant") return `${field("URL", "home_assistant.url", c.home_assistant.url, { mono: 1, ph: "http://192.168.1.70:8123" })}${secretField(Tx("Token di accesso", "Access token"), "home_assistant_token")}
      <label class="sf wide"><span>${Tx("Entità da mostrare (separate da virgola)", "Entities to show (comma separated)")}</span><input data-ents="1" class="mono" value="${e((c.home_assistant.entities || []).join(", "))}" placeholder="sensor.living_room_temperature, light.kitchen" autocomplete="off" spellcheck="false"></label>
      <div class="hint">${Tx("Token: il tuo profilo in Home Assistant → Sicurezza → Token di accesso a lunga durata. Senza entità vedi luci accese e persone in casa.", "Token: your Home Assistant profile → Security → Long-lived access tokens. With no entities you see lights on and people at home.")}</div>
      <div class="sres">${res(id)}${testBtn(id)}</div>`;
    if (id === "custom") return c.custom.map((w, i) => `<div class="sub">${field(Tx("Titolo del riquadro", "Widget title"), `custom.${i}.nome`, w.nome, { ph: Tx("Es. Stazione meteo", "e.g. Weather station") })}${field(Tx("Indirizzo JSON", "JSON address"), `custom.${i}.url`, w.url, { mono: 1, ph: "http://192.168.1.80/api/status" })}
      ${field(Tx("Link da aprire (facoltativo)", "Link to open (optional)"), `custom.${i}.link`, w.link, { mono: 1 })}
      <div class="two">${field(Tx("Intestazione (facoltativa)", "Header (optional)"), `custom.${i}.intestazione`, w.intestazione, { mono: 1, ph: "Authorization" })}${secretField(Tx("Valore segreto", "Secret value"), w.token_segreto)}</div>
      ${(w.campi || []).map((f, j) => `<div class="cfr">${field(Tx("Etichetta", "Label"), `custom.${i}.campi.${j}.etichetta`, f.etichetta, { ph: Tx("Temperatura", "Temperature") })}${field(Tx("Percorso", "Path"), `custom.${i}.campi.${j}.percorso`, f.percorso, { mono: 1, ph: "data.temp" })}${field(Tx("Unità", "Unit"), `custom.${i}.campi.${j}.unita`, f.unita, { ph: "°C" })}<button class="mini" data-del="custom.${i}.campi.${j}">✕</button></div>`).join("")}
      <div class="sres">${res("custom" + i)}<span><button class="mini add" data-add="cf.${i}">+ ${Tx("Campo", "Field")}</button>${c.custom.length > 1 ? `<button class="mini" data-del="custom.${i}">✕</button>` : ""}${testBtn("custom", `data-i="${i}"`)}</span></div></div>`).join("") +
      `<button class="mini add" data-add="custom">+ ${Tx("Aggiungi widget", "Add widget")}</button>
      <div class="hint">${Tx("Premi <b>Prova</b> senza campi: ti mostro i percorsi disponibili (es. <span class=mono>data.0.temp</span>). Il primo campo è il numero grande. Il valore segreto è inviato così com'è, es. <span class=mono>Bearer abc123</span>.", "Press <b>Test</b> with no fields: I'll show the available paths (e.g. <span class=mono>data.0.temp</span>). The first field is the big number. The secret value is sent as is, e.g. <span class=mono>Bearer abc123</span>.")}</div>`;
    if (id === "rss") return `${field(Tx("Titolo del riquadro", "Widget title"), "rss_titolo", c.rss_titolo, { ph: Tx("Notizie", "News") })}` + c.rss.map((f, i) => `<div class="sub row2">${field(Tx("Nome", "Name"), `rss.${i}.nome`, f.nome)}${field("Feed URL", `rss.${i}.url`, f.url, { mono: 1 })}
      <div class="sres">${res("rss" + i)}<span>${c.rss.length > 1 ? `<button class="mini" data-del="rss.${i}">✕</button>` : ""}${testBtn("rss", `data-i="${i}"`)}</span></div></div>`).join("") +
      `<button class="mini add" data-add="rss">+ ${Tx("Aggiungi feed", "Add feed")}</button>`;
    return "";
  }

  // ---------------------------------------------------------------- passi / steps
  function step1() {
    const pwHas = W.present.password_pagina;
    return `<div class="s1"><div><div class="eyebrow">${W.first ? Tx("Benvenuto · prima configurazione", "Welcome · first setup") : Tx("Impostazioni · generale", "Settings · general")}</div>
      <h1>${W.first ? Tx("La tua casa,<br><em>in una pagina.</em>", "Your home,<br><em>on one page.</em>") : Tx("Le tue<br><em>impostazioni.</em>", "Your<br><em>settings.</em>")}</h1>
      <p class="lede">${!W.first ? Tx("È già tutto configurato: cambia solo quello che ti serve e premi Salva. Per uscire senza cambiare niente premi ✕.", "Everything is already set up: change only what you need and press Save. To leave without changes press ✕.") : Tx("Ci vogliono due minuti. Dimmi come ti chiami, scegli una password e poi colleghiamo i servizi che usi. Quelli che non hai, semplicemente non compaiono.", "It takes two minutes. Tell me your name, pick a password, then connect the services you use. The ones you don't have simply won't show up.")}</p>
      <div class="pv"><span class="t2">${Tx("Anteprima del saluto", "Greeting preview")}</span><b>${typeof greeting === "function" ? greeting(new Date().getHours()) : "Hi"}${W.cfg.persona ? `, <em>${e(W.cfg.persona)}.</em>` : "."}</b></div>
      ${backupCard()}</div>
      <div class="card sform">
        ${field(Tx("Come ti chiami?", "What's your name?"), "persona", W.cfg.persona, { wide: 1 })}
        ${field(Tx("Come si chiama la tua casa?", "What's your home called?"), "nome", W.cfg.nome, { wide: 1, ph: Tx("Casa Rossi", "Smith Home") })}
        <div class="two">${secretField(Tx("Password della pagina", "Page password"), "password_pagina")}<label class="sf"><span>${Tx("Ripeti", "Repeat")}</span><input id="pw2" type="password" placeholder="${pwHas ? "••••••" : ""}" autocomplete="new-password"></label></div>
        <div class="hint">${pwHas ? Tx("Lascia vuoto per tenere quella di adesso.", "Leave empty to keep the current one.") : Tx("Consigliata: senza password chiunque in casa può riavviare le app o accendere il PC.", "Recommended: without a password anyone at home can restart apps or wake your PC.")}</div>
        <label class="sf"><span>${Tx("Lingua", "Language")}</span><div class="langs"><button data-lang="it" class="${LANG === "it" ? "sel" : ""}">Italiano</button><button data-lang="en" class="${LANG === "en" ? "sel" : ""}">English</button></div></label>
        <label class="sf"><span>${Tx("Tema", "Theme")}</span><div class="langs">${[["classic", Tx("Classico", "Classic")], ["journal", Tx("Giornale", "Journal")], ["breath", Tx("Respiro", "Breath")], ["control", Tx("Sala di controllo", "Control room")]].map(([k, n]) => `<button data-theme="${k}" class="${(W.cfg.tema || "classic") === k ? "sel" : ""}">${n}</button>`).join("")}</div></label>
        <div class="two"><label class="sf"><span>${Tx("Fuso orario", "Time zone")}</span><input data-p="fuso_orario" list="tzlist" class="mono" value="${e(W.cfg.fuso_orario || "")}" placeholder="${e(browserTz())}" autocomplete="off" spellcheck="false"></label>
        ${field(Tx("Controlla i servizi ogni (secondi)", "Check services every (seconds)"), "secondi_controllo", W.cfg.secondi_controllo || 30, { ph: "30" })}</div>
        <datalist id="tzlist">${tzList().map(z => `<option value="${e(z)}">`).join("")}</datalist>
        <div class="hint">${Tx("Fuso orario: Europe/Rome per l'Italia. Controllo: tra 15 e 600 secondi; più alto = meno lavoro per il server.", "Time zone: e.g. Europe/London. Check: 15 to 600 seconds; higher = less work for the server.")}</div>
        ${W.version ? `<div class="hint">Hommet ${e(W.version)}${W.newVersion ? ` · <b>${Tx(`È disponibile la versione ${e(W.newVersion)}`, `Version ${e(W.newVersion)} is available`)}</b> · <a href="${Tx("https://github.com/Leomet9uno/Hommet/blob/main/README.it.md#aggiornare", "https://github.com/Leomet9uno/Hommet#updating")}" target="_blank" rel="noopener">${Tx("come aggiornare", "how to update")}</a>` : ""}</div>` : ""}
      </div></div>`;
  }
  // ---------------------------------------------------------------- backup e ripristino / backup and restore
  const KEY_NAMES = { page_password: () => Tx("password della pagina", "page password"), truenas_api_key: () => Tx("chiave di TrueNAS", "TrueNAS key"), paperless_token: () => "Paperless", hetzner_token: () => "Hetzner",
    telegram_token: () => "Telegram", telegram_chat_id: () => "Telegram (chat id)", proxmox_token: () => "Proxmox", home_assistant_token: () => "Home Assistant", ical_calendars: () => Tx("link dei calendari", "calendar links") };
  const keyName = k => KEY_NAMES[k] ? KEY_NAMES[k]() : k.replace(/^adguard_/, "AdGuard ").replace(/^pihole_/, "Pi-hole ").replace(/^custom_/, "widget ").replace(/_username$/, Tx(" (utente)", " (username)")).replace(/_(password|token)$/, "");
  const pwField = (id, label) => `<label class="sf"><span>${label}</span><input id="${id}" type="password" autocomplete="off"></label>`;
  function backupCard() {
    const b = W.bk, msg = `<div class="hint${b.ko ? " ko" : b.msg ? " ok" : ""}" id="bkmsg">${e(b.msg || "")}</div>`;
    if (b.file) {
      const sealed = !!b.file.sealed, when = String(b.file.date || "").slice(0, 16).replace("T", " ");
      return `<div class="card sform bkc"><div class="eyebrow">${Tx("Ripristina", "Restore")}</div>
        <div class="hint">${Tx(`Backup del <b>${e(when)}</b> (Hommet ${e(b.file.version)}).`, `Backup from <b>${e(when)}</b> (Hommet ${e(b.file.version)}).`)} ${W.first ? "" : Tx("Sostituisce le impostazioni di adesso.", "It replaces the current settings.")} ${sealed ? "" : Tx("Non contiene password e chiavi.", "It has no passwords or keys in it.")}</div>
        ${sealed && !b.nokeys ? pwField("bkpw", Tx("Password scelta quando hai fatto il backup", "Password you chose when making the backup")) : ""}
        ${sealed ? `<label class="sf chk"><input type="checkbox" data-bknokeys ${b.nokeys ? "checked" : ""}><span>${Tx("Non la ricordo: ripristina senza password e chiavi", "I don't remember it: restore without passwords and keys")}</span></label>` : ""}
        ${msg}<div class="bkb"><button class="btn ghost" data-bkcancel>${Tx("Annulla", "Cancel")}</button><button class="btn light" data-bkrestore>${Tx("Ripristina", "Restore")}</button></div></div>`;
    }
    const pick = `<label class="btn ghost bkpick">${Tx("Ripristina da file", "Restore from file")}<input type="file" accept=".json,application/json" data-bkfile></label>`;
    if (W.first) return `<div class="card sform bkc"><div class="eyebrow">${Tx("Hai già un backup?", "Already have a backup?")}</div><div class="hint">${Tx("Carica il file salvato da Hommet e ritrovi tutto com'era.", "Load the file saved by Hommet and find everything as it was.")}</div>${msg}<div class="bkb">${pick}</div></div>`;
    return `<div class="card sform bkc"><div class="eyebrow">Backup</div>
      <div class="hint">${Tx("Un file con impostazioni, disposizione e misure dello spazio. Tienilo fuori da questo server: se si rompe la microSD, riparti da lì.", "One file with settings, layout and space measurements. Keep it away from this server: if the SD card dies, you start again from there.")}</div>
      <label class="sf chk"><input type="checkbox" data-bkkeys ${b.keys ? "checked" : ""} ${W.present.password_pagina || W.envPw ? "" : "disabled"}><span>${Tx("Includi anche password e chiavi (cifrate)", "Also include passwords and keys (encrypted)")}</span></label>
      ${W.present.password_pagina || W.envPw ? "" : `<div class="hint">${Tx("Per includerle serve prima una password della pagina.", "To include them, set a page password first.")}</div>`}
      ${b.keys ? `${pwField("bkpage", Tx("Password della pagina, per conferma", "Page password, to confirm"))}<div class="two">${pwField("bkpw", Tx("Password per il file (min. 8)", "Password for the file (min. 8)"))}${pwField("bkpw2", Tx("Ripeti", "Repeat"))}</div>
      <div class="hint">${Tx("Segnati la password del file: senza, le chiavi non si recuperano.", "Write the file password down: without it the keys can't be recovered.")}</div>` : ""}
      ${msg}<div class="bkb">${pick}<button class="btn light" data-bksave>${Tx("Scarica backup", "Download backup")}</button></div></div>`;
  }
  // ridisegna solo il riquadro: quello che stai scrivendo negli altri campi resta / redraw only the card: what you are typing elsewhere stays
  function drawBackup(msg, ko) { W.bk.msg = msg || ""; W.bk.ko = !!ko; const c = document.querySelector(".bkc"); if (c) c.outerHTML = backupCard(); }
  function backupMsg(msg, ko) { const m = document.getElementById("bkmsg"); if (m) { m.textContent = msg; m.className = "hint" + (ko ? " ko" : msg ? " ok" : ""); } }
  const val = id => (document.getElementById(id) || {}).value || "";
  async function downloadBackup(btn) {
    const keys = W.bk.keys;
    if (keys && val("bkpw").length < 8) return backupMsg(Tx("La password del file deve avere almeno 8 caratteri.", "The file password must be at least 8 characters."), true);
    if (keys && val("bkpw") !== val("bkpw2")) return backupMsg(Tx("Le due password del file non sono uguali.", "The two file passwords don't match."), true);
    btn.disabled = true;
    try {
      const r = await post("/api/backup", keys ? { chiavi: true, password_pagina: val("bkpage"), password_file: val("bkpw") } : {});
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore || Tx("errore", "error"));
      const a = document.createElement("a"), u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" }));
      a.href = u; a.download = `hommet-backup-${String(j.date).slice(0, 10)}.json`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
      W.bk.keys = false;
      drawBackup(keys ? Tx("Backup scaricato, con le chiavi cifrate.", "Backup downloaded, with the keys encrypted.") : Tx("Backup scaricato (senza password e chiavi).", "Backup downloaded (without passwords and keys)."));
    } catch (err) { btn.disabled = false; backupMsg(err.message, true); }
  }
  async function pickBackup(input) {
    const f = input.files[0];
    if (!f) return;
    let j = null;
    try { if (f.size < 900000) j = JSON.parse(await f.text()); } catch (err) {}
    if (!j || !j.hommet_backup || !j.settings) return drawBackup(Tx("Questo file non è un backup di Hommet.", "This file is not a Hommet backup."), true);
    W.bk = { file: j }; drawBackup();
  }
  async function restore(btn) {
    btn.disabled = true;
    backupMsg(Tx("Ripristino…", "Restoring…"));
    try {
      const r = await post("/api/ripristina", { file: W.bk.file, password_file: val("bkpw"), senza_chiavi: !!W.bk.nokeys, lingua: LANG });
      const j = await r.json();
      if (!r.ok) throw new Error(j.errore || Tx("errore", "error"));
      const miss = (j.mancano || []).map(keyName);
      document.querySelector(".sfoot").innerHTML = "";
      document.querySelector(".sbodyw").innerHTML = `<div class="sdone"><div class="sv-v"><i>✓</i>${Tx("Ripristinato. Hommet si sta riavviando…", "Restored. Hommet is restarting…")}</div>${miss.length ? `<p class="lede">${Tx("Da reinserire in ⚙", "To type in again in ⚙")}: <b>${miss.map(e).join(", ")}</b>.</p><button class="btn light" data-reload>${Tx("Apri Hommet", "Open Hommet")}</button>` : ""}</div>`;
      if (!miss.length) await waitRestart();
    } catch (err) { btn.disabled = false; backupMsg(err.message, true); }
  }
  async function waitRestart() {
    for (let k = 0; k < 30; k++) {
      await new Promise(r2 => setTimeout(r2, 1000));
      try { const t = await fetch("/api/dati", { cache: "no-store" }); if (t.status === 200 || t.status === 401) break; } catch (err) {}
    }
    location.reload();
  }
  document.addEventListener("change", ev => {
    if (!window.SETUP_OPEN) return;
    const t = ev.target;
    if (t.hasAttribute("data-bkfile")) pickBackup(t);
    else if (t.hasAttribute("data-bkkeys")) { W.bk.keys = t.checked; drawBackup(); }
    else if (t.hasAttribute("data-bknokeys")) { W.bk.nokeys = t.checked; drawBackup(); }
  });

  function browserTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome"; } catch (err) { return "Europe/Rome"; } }
  function tzList() { try { return Intl.supportedValuesOf("timeZone"); } catch (err) { return []; } }
  function validTz(z) { try { Intl.DateTimeFormat("en", { timeZone: z }); return true; } catch (err) { return false; } }
  function step2() {
    return `<div class="shead"><div><div class="eyebrow">${Tx("Servizi", "Services")}</div><h2>${Tx("Cosa c'è <em>a casa tua?</em>", "What's <em>in your home?</em>")}</h2></div>
      <div class="t2 sdesc">${Tx("Accendi quelli che usi. <b>Prova</b> controlla subito indirizzo e chiave.", "Turn on the ones you use. <b>Test</b> checks address and key right away.")}</div></div>
      <div class="sgrid">${SERVICES.map(s => { const on = isOn(s.id); return `<div class="card svc-c${on ? "" : " spento"}${on && s.id === "custom" ? " wide" : ""}"><div class="sh"><img src="${ICON_CDN}${s.icon}.png" alt="" onerror="this.style.visibility='hidden'"><div><div class="n">${e(nm(s))}</div><div class="d">${e(s.d())}</div></div><button class="tog${on ? " on" : ""}" data-tog="${s.id}" aria-label="on/off"></button></div>${on ? `<div class="sbody">${serviceBody(s.id)}</div>` : ""}</div>`; }).join("")}</div>`;
  }
  function step3() {
    const c = W.cfg;
    c.app = c.app || []; c.dispositivi = c.dispositivi || [];
    const apps = c.app.map((g, gi) => `<div class="card grpc">${field(Tx("Gruppo", "Group"), `app.${gi}.gruppo`, g.gruppo, { wide: 1 })}
      ${(g.app || []).map((a, ai) => `<div class="arow"><span class="aic">${a.icona ? `<img src="${a.icona.startsWith("http") ? e(a.icona) : ICON_CDN + e(a.icona) + ".png"}" alt="" onerror="this.style.visibility='hidden'">` : ""}</span>
        ${field(Tx("Nome", "Name"), `app.${gi}.app.${ai}.nome`, a.nome)}${field("URL", `app.${gi}.app.${ai}.url`, a.url, { mono: 1 })}${field(Tx("Icona", "Icon"), `app.${gi}.app.${ai}.icona`, a.icona, { mono: 1, ph: "jellyfin" })}
        ${field(Tx("Monitor Uptime Kuma", "Uptime Kuma monitor"), `app.${gi}.app.${ai}.monitor`, a.monitor)}${field(Tx("App TrueNAS", "TrueNAS app"), `app.${gi}.app.${ai}.truenas`, a.truenas, { mono: 1 })}
        <button class="mini" data-del="app.${gi}.app.${ai}">✕</button></div>`).join("")}
      <div class="sres"><button class="mini add" data-add="app.${gi}">+ ${Tx("App", "App")}</button><button class="mini" data-del="app.${gi}">${Tx("Elimina gruppo", "Delete group")}</button></div></div>`).join("");
    const devs = c.dispositivi.map((d, i) => `<div class="arow dev">${field(Tx("Nome", "Name"), `dispositivi.${i}.nome`, d.nome)}${field("IP", `dispositivi.${i}.ip`, d.ip, { mono: 1 })}
      ${field(Tx("MAC (per accenderlo)", "MAC (to power on)"), `dispositivi.${i}.mac`, d.mac, { mono: 1, ph: "aa:bb:cc:dd:ee:ff" })}${field(Tx("Descrizione", "Description"), `dispositivi.${i}.descr`, d.descr)}
      ${field(Tx("Agente salute (facoltativo)", "Health agent (optional)"), `dispositivi.${i}.salute`, d.salute, { mono: 1, ph: "http://…:9101/" })}
      ${d.questo ? "" : `${field(Tx("Utente SSH (per spegnerlo)", "SSH user (to shut it down)"), `dispositivi.${i}.ssh_utente`, d.ssh_utente, { mono: 1, ph: Tx("es. leonardo", "e.g. alex") })}${d.ssh_utente ? field(Tx("Comando per spegnere", "Shutdown command"), `dispositivi.${i}.comando_spegni`, d.comando_spegni, { mono: 1, ph: "shutdown /s /t 0" }) : ""}`}
      <label class="sf chk"><input type="checkbox" data-chk="questo.${i}" ${d.questo ? "checked" : ""}><span>${Tx("È questo server", "This server")}</span></label>
      <button class="mini" data-del="dispositivi.${i}">✕</button></div>`).join("");
    return `<div class="shead"><div><div class="eyebrow">${Tx("App e dispositivi", "Apps and devices")}</div><h2>${Tx("Le tue <em>scorciatoie.</em>", "Your <em>shortcuts.</em>")}</h2></div>
      <div class="t2 sdesc">${Tx("Icona: il nome di <a href='https://dashboardicons.com' target='_blank' rel='noopener'>dashboardicons.com</a> (es. jellyfin, plex). Monitor e App TrueNAS collegano l'icona allo stato e al riavvio.", "Icon: a name from <a href='https://dashboardicons.com' target='_blank' rel='noopener'>dashboardicons.com</a> (e.g. jellyfin, plex). Monitor and TrueNAS app link the icon to status and restart.")}</div></div>
      <div class="s3"><div class="col">${apps}<button class="mini add" data-add="group">+ ${Tx("Aggiungi gruppo", "Add group")}</button></div>
      <div class="col"><div class="card grpc"><div class="eyebrow" style="margin-bottom:10px">${Tx("Dispositivi", "Devices")}</div>${devs}
      <div class="sres"><button class="mini add" data-add="dev">+ ${Tx("Dispositivo", "Device")}</button></div>
      ${field(Tx("Broadcast per accendere (Wake-on-LAN)", "Wake-on-LAN broadcast"), "rete.broadcast", (c.rete || {}).broadcast, { mono: 1, ph: "192.168.1.255" })}
      ${c.dispositivi.some(d => d.ssh_utente) ? `<div class="sshk"><div class="t2">${Tx("Chiave di Hommet da copiare sul PC (vedi README, \"Spegnere un PC\"). Non è segreta.", "Hommet's key to copy to the PC (see README, \"Shutting down a PC\"). It is not secret.")}</div>
        <div class="sshv mono" id="sshkey">${W.sshKey ? e(W.sshKey) : Tx("…", "…")}</div><button class="mini" data-copykey>${Tx("Copia", "Copy")}</button></div>` : ""}</div></div></div>`;
  }
  function step4() {
    const on = SERVICES.filter(s => isOn(s.id));
    const nApps = (W.cfg.app || []).reduce((a, g) => a + (g.app || []).length, 0);
    const pw = W.present.password_pagina || W.sec.password_pagina;
    const tested = on.map(s => { const r = W.res[s.id] || W.res[s.id + "0"] || W.res[(s.id === "calendario" ? "cal" : s.id) + "0"]; return `<div class="sumr"><img src="${ICON_CDN}${s.icon}.png" alt="" onerror="this.style.visibility='hidden'"><span>${e(nm(s))}</span>${r ? `<b class="${r.ok ? "ok" : "ko"}">${e(r.msg)}</b>` : `<b class="t2">${Tx("non provato", "not tested")}</b>`}</div>`; }).join("");
    return `<div class="shead"><div><div class="eyebrow">${Tx("Riepilogo", "Summary")}</div><h2>${Tx("Tutto <em>pronto?</em>", "All <em>set?</em>")}</h2></div></div>
      <div class="s4"><div class="card">${tested || `<div class="t2">${Tx("Nessun servizio acceso: va bene anche così.", "No services turned on: that's fine too.")}</div>`}</div>
      <div class="card sumside"><div class="big serif">${nApps}</div><div class="t2">${Tx("app", "apps")}</div><div class="big serif">${(W.cfg.dispositivi || []).length}</div><div class="t2">${Tx("dispositivi", "devices")}</div>
      <div class="${pw ? "ok" : "ko"}" style="margin-top:14px">● ${pw ? Tx("Pagina protetta da password", "Page protected by password") : Tx("Pagina senza password", "Page without password")}</div>
      <div id="serr" class="ko" style="margin-top:12px"></div></div></div>`;
  }

  const STEPS = [step1, step2, step3, step4];
  async function loadSshKey() {
    if (W.sshKey || W.sshLoading) return;
    const w0 = W;
    let key = "";
    W.sshLoading = true;
    try { const r = await post("/api/chiave_ssh", {}); const j = await r.json(); key = j.chiave || (j.errore ? "⚠ " + j.errore : ""); }
    catch (err) {}
    if (W !== w0) return;
    W.sshKey = key; W.sshLoading = false;
    const el = document.getElementById("sshkey"); if (el) el.textContent = W.sshKey;
  }
  function draw() {
    const names = [Tx("Benvenuto", "Welcome"), Tx("Servizi", "Services"), Tx("App e dispositivi", "Apps & devices"), Tx("Riepilogo", "Summary")];
    const brand = (W.cfg.nome || "Hommet").split(" ");
    document.getElementById("app").innerHTML = `<div class="setup">
      <div class="stop"><div class="brand">${brand.length > 1 ? `${e(brand[0])} <em>${e(brand.slice(1).join(" "))}</em>` : e(brand[0])}</div>
      <div class="steps">${names.map((n, i) => `<button data-step="${i}" class="${i < W.step ? "fin" : i === W.step ? "cur" : ""}" title="${n}"><i></i><span>${n}</span></button>`).join("")}<span class="mono t2">${W.step + 1} ${Tx("di", "of")} 4</span>${W.first ? "" : `<button class="edbtn" data-close title="${Tx("Chiudi senza salvare", "Close without saving")}">✕</button>`}</div></div>
      <div class="sbodyw">${STEPS[W.step]()}</div>
      <div class="sfoot"><span class="t2">${W.first && W.step === 0 ? Tx("Potrai cambiare tutto dopo, dall'ingranaggio ⚙", "You can change everything later from the ⚙ gear") : ""}</span>
      <div>${W.step ? `<button class="btn ghost" data-prev>← ${Tx("Indietro", "Back")}</button>` : ""}${W.step < 3 ? `<button class="btn ${W.first ? "light" : "ghost"}" data-next>${Tx("Avanti", "Next")} →</button>` : ""}${W.first && W.step < 3 ? "" : `<button class="btn light" data-save>${W.first ? Tx("Salva e apri Hommet", "Save and open Hommet") : Tx("Salva", "Save")}</button>`}</div></div></div>`;
    document.getElementById("tab").style.display = "none";
    document.getElementById("app").classList.add("plain");
    document.documentElement.classList.add("free");
    if (W.step === 2 && (W.cfg.dispositivi || []).some(d => d.ssh_utente)) loadSshKey();
  }

  // ---------------------------------------------------------------- dati / data
  function setPath(obj, path, val) {
    const k = path.split("."); let o = obj;
    for (let i = 0; i < k.length - 1; i++) { const n = /^\d+$/.test(k[i + 1]); o[k[i]] = o[k[i]] ?? (n ? [] : {}); o = o[k[i]]; }
    o[k.at(-1)] = val;
  }
  function getParent(obj, path) { const k = path.split("."); let o = obj; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; return [o, k.at(-1)]; }

  document.addEventListener("input", ev => {
    if (!window.SETUP_OPEN) return;
    const t = ev.target;
    if (t.dataset.p) {
      if (t.dataset.p.startsWith("cal.")) { const [, i, f] = t.dataset.p.split("."); W.cals[+i][f] = t.value; }
      else setPath(W.cfg, t.dataset.p, t.dataset.p.endsWith("minuti") || t.dataset.p.endsWith("giorni") || t.dataset.p === "secondi_controllo" ? (parseInt(t.value) || "") : t.value);
      if (t.dataset.p === "persona" || t.dataset.p === "nome") { const p = document.querySelector(".pv b"); if (p && t.dataset.p === "persona") p.innerHTML = `${greeting(new Date().getHours())}${t.value ? `, <em>${e(t.value)}.</em>` : "."}`; }
    }
    if (t.dataset.s) W.sec[t.dataset.s] = t.value;
    if (t.dataset.ents) W.cfg.home_assistant.entities = t.value.split(",").map(x => x.trim()).filter(Boolean);
    if (t.dataset.cal) W.cals[+t.dataset.cal].url = t.value;
    if (t.dataset.calcol) W.cals[+t.dataset.calcol].colore = t.value;
  });
  document.addEventListener("change", ev => {
    if (!window.SETUP_OPEN) return;
    const t = ev.target;
    if (t.dataset.chk === "riavvio") { W.cfg.riavvio_automatico = W.cfg.riavvio_automatico || { minuti: 5 }; W.cfg.riavvio_automatico.attivo = t.checked; }
    else if (t.dataset.p && t.dataset.p.endsWith(".ssh_utente")) draw(); // mostra comando e chiave / show command and key
    else if (t.dataset.chk && t.dataset.chk.startsWith("questo.")) { const i = +t.dataset.chk.split(".")[1]; W.cfg.dispositivi.forEach((d, j) => { if (j === i) d.questo = t.checked; else if (t.checked) delete d.questo; }); draw(); }
  });

  async function runTest(id, i) {
    const w0 = W, c = W.cfg, key = ["adguard", "rss", "pihole", "custom"].includes(id) ? id + i : id === "calendario" ? "cal" + i : id;
    let body = { servizio: id, impostazioni: {}, segreti: {} };
    if (id === "truenas") body = { servizio: id, impostazioni: c.truenas, segreti: { truenas_chiave_api: W.sec.truenas_chiave_api || "" } };
    else if (id === "uptime_kuma" || id === "scrutiny") body.impostazioni = c[id];
    else if (id === "paperless") body = { servizio: id, impostazioni: c.paperless, segreti: { paperless_token: W.sec.paperless_token || "" } };
    else if (id === "hetzner") body.segreti = { hetzner_token: W.sec.hetzner_token || "" };
    else if (id === "adguard") { const a = c.adguard[i]; body.impostazioni = { ...a, utente: W.sec[a.utente_segreto] || "", password: W.sec[a.password_segreta] || "" }; }
    else if (id === "calendario") body.impostazioni = { url: W.cals[i].url, indice: W.cals[i].presente ? W.cals[i].oi : null };
    else if (id === "rss") body.impostazioni = c.rss[i];
    else if (id === "pihole") { const a = c.pihole[i]; body.impostazioni = { ...a, password: W.sec[a.password_segreta] || "" }; }
    else if (id === "proxmox") body = { servizio: id, impostazioni: c.proxmox, segreti: { proxmox_token: W.sec.proxmox_token || "" } };
    else if (id === "home_assistant") body = { servizio: id, impostazioni: c.home_assistant, segreti: { home_assistant_token: W.sec.home_assistant_token || "" } };
    else if (id === "custom") { const w = c.custom[i]; body.impostazioni = { ...w, token: W.sec[w.token_segreto] || "" }; }
    body.lingua = LANG;
    W.res[key] = { busy: true, msg: Tx("prova in corso…", "testing…") }; draw();
    let out;
    try { const r = await post("/api/prova", body); const j = await r.json(); out = { ok: j.ok, msg: j.msg || Tx("errore", "error") }; }
    catch (err) { out = { ok: false, msg: Tx("nessuna risposta", "no response") }; }
    if (W !== w0) return; // impostazioni chiuse nel frattempo / settings closed meanwhile
    W.res[key] = out;
    if (i === 0) W.res[id] = out;
    if (window.SETUP_OPEN) draw();
  }

  function validate() {
    const p1 = W.sec.password_pagina || "", p2 = (document.getElementById("pw2") || {}).value;
    if (W.step === 0 && p1 && p2 !== undefined && p1 !== p2) return Tx("Le due password non sono uguali.", "The two passwords don't match.");
    const tz = (W.cfg.fuso_orario || "").trim();
    if (W.step === 0 && tz && !validTz(tz)) return Tx(`Fuso orario sconosciuto: ${tz}. Esempio: Europe/Rome`, `Unknown time zone: ${tz}. Example: Europe/London`);
    const sec = W.cfg.secondi_controllo;
    if (W.step === 0 && sec !== undefined && sec !== "" && (sec < 15 || sec > 600)) return Tx("Il controllo va da 15 a 600 secondi.", "Check interval must be 15 to 600 seconds.");
    return "";
  }

  async function save() {
    const c = clone(W.cfg);
    c.lingua = LANG;
    if (!W.on.calendario) { delete c.calendario; }
    const segreti = { ...W.sec };
    // AdGuard: chiavi dei segreti uniche / unique secret keys
    (c.adguard || []).forEach((a, i) => { a.utente_segreto = a.utente_segreto || `adguard_${i + 1}_username`; a.password_segreta = a.password_segreta || `adguard_${i + 1}_password`; });
    if (!W.on.hetzner) segreti.hetzner_token = null;
    (c.pihole || []).forEach((a, i) => { a.password_segreta = a.password_segreta || `pihole_${i + 1}_password`; });
    if (c.proxmox === undefined) segreti.proxmox_token = null;
    if (c.home_assistant === undefined) segreti.home_assistant_token = null;
    else c.home_assistant.entities = (c.home_assistant.entities || []).filter(Boolean);
    c.custom = (c.custom || []).filter(w => w.url && w.url !== "https://" && w.url !== "http://");
    c.custom.forEach(w => {
      w.campi = (w.campi || []).filter(f => f.percorso);
      w.campi.forEach(f => Object.keys(f).forEach(k => { if (f[k] === "") delete f[k]; }));
      ["link", "intestazione"].forEach(k => { if (!w[k]) delete w[k]; });
      if (!w.nome) w.nome = Tx("Widget", "Widget");
    });
    (c.rss || []).splice(0, c.rss ? c.rss.length : 0, ...(c.rss || []).filter(f => f.url));
    (c.app || []).forEach(g => { g.app = (g.app || []).filter(a => a.nome || a.url); g.app.forEach(a => Object.keys(a).forEach(k => { if (a[k] === "") delete a[k]; })); });
    c.dispositivi = (c.dispositivi || []).filter(d => d.nome || d.ip);
    c.dispositivi.forEach((d, i) => { d.id = d.id || "d" + (i + 1) + Date.now().toString(36).slice(-3); Object.keys(d).forEach(k => { if (d[k] === "") delete d[k]; }); });
    // chiavi di server e widget tolti: si cancellano / keys of removed servers and widgets: deleted
    const used = new Set([...(c.adguard || []), ...(c.pihole || []), ...c.custom].flatMap(x => [x.utente_segreto, x.password_segreta, x.token_segreto]));
    Object.keys({ ...W.present, ...segreti }).forEach(k => { if (/^(adguard|pihole|custom)_/.test(k) && !used.has(k)) segreti[k] = null; });
    const body = { impostazioni: c, segreti, calendari: W.on.calendario ? W.cals.map(k => ({ nome: k.nome, colore: k.colore, url: k.url, indice: k.presente ? k.oi : null })) : [] };
    const btn = document.querySelector("[data-save]"); btn.textContent = Tx("Salvataggio…", "Saving…"); btn.disabled = true;
    try {
      const r = await post("/api/config", body);
      if (!r.ok) throw new Error((await r.json()).errore || "errore");
      document.querySelector(".sbodyw").innerHTML = `<div class="sdone"><div class="sv-v"><i>✓</i>${Tx("Salvato. Hommet si sta riavviando…", "Saved. Hommet is restarting…")}</div></div>`;
      await waitRestart();
    } catch (err) { btn.disabled = false; btn.textContent = Tx("Riprova", "Try again"); const s = document.getElementById("serr"); if (s) s.textContent = err.message; else alertErr(err.message); }
  }

  document.addEventListener("click", async ev => {
    if (!window.SETUP_OPEN) return;
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.lang) { setLang(b.dataset.lang); draw(); return; }
    if (b.dataset.theme) { W.cfg.tema = b.dataset.theme; draw(); return; }
    if (b.hasAttribute("data-copykey")) {
      const el = document.getElementById("sshkey"), rg = document.createRange();
      rg.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      let ok = false; try { ok = document.execCommand("copy"); } catch (err) {}
      if (!ok && navigator.clipboard) { try { await navigator.clipboard.writeText(el.textContent); ok = true; } catch (err) {} }
      b.textContent = ok ? Tx("Copiata ✓", "Copied ✓") : Tx("Selezionata: premi Ctrl+C", "Selected: press Ctrl+C");
      return;
    }
    if (b.hasAttribute("data-bksave")) return downloadBackup(b);
    if (b.hasAttribute("data-bkrestore")) return restore(b);
    if (b.hasAttribute("data-bkcancel")) { W.bk = {}; drawBackup(); return; }
    if (b.hasAttribute("data-reload")) { b.disabled = true; return waitRestart(); }
    if (b.dataset.tog) { toggle(b.dataset.tog); draw(); return; }
    if (b.dataset.test) { runTest(b.dataset.test, +(b.dataset.i || 0)); return; }
    if (b.dataset.add) {
      const a = b.dataset.add, c = W.cfg;
      if (a === "adguard") c.adguard.push(newAdguard(freeNum(c.adguard, "adguard")));
      else if (a === "cal") W.cals.push({ nome: "", colore: "#F07A62", url: "", presente: false });
      else if (a === "rss") c.rss.push({ nome: "", url: "" });
      else if (a === "pihole") c.pihole.push(newPihole(freeNum(c.pihole, "pihole")));
      else if (a === "custom") c.custom.push(newCustom());
      else if (a.startsWith("cf.")) { const w = c.custom[+a.split(".")[1]]; (w.campi = w.campi || []).push({ etichetta: "", percorso: "", unita: "" }); }
      else if (a === "group") c.app.push({ gruppo: Tx("Nuovo gruppo", "New group"), app: [{ nome: "", url: "http://", icona: "" }] });
      else if (a === "dev") c.dispositivi.push({ nome: "", ip: "" });
      else if (a.startsWith("app.")) c.app[+a.split(".")[1]].app.push({ nome: "", url: "http://", icona: "" });
      draw(); return;
    }
    if (b.dataset.del) {
      if (b.dataset.del.startsWith("cal.")) W.cals.splice(+b.dataset.del.split(".")[1], 1);
      else { const [o, k] = getParent(W.cfg, b.dataset.del); o.splice(+k, 1); }
      const kind = b.dataset.del.split(".")[0]; // gli esiti delle prove seguono la posizione: da rifare / test results follow the position: clear them
      Object.keys(W.res).forEach(k => { if (k === kind || /^\d+$/.test(k.slice(kind.length)) && k.startsWith(kind) || kind === "cal" && k === "calendario") delete W.res[k]; });
      draw(); return;
    }
    if (b.dataset.step !== undefined) { const err = validate(); if (err) return alertErr(err); W.step = +b.dataset.step; draw(); scrollTo(0, 0); return; }
    if (b.hasAttribute("data-next")) { const err = validate(); if (err) return alertErr(err); W.step++; draw(); scrollTo(0, 0); return; }
    if (b.hasAttribute("data-prev")) { W.step--; draw(); scrollTo(0, 0); return; }
    if (b.hasAttribute("data-close")) { window.SETUP_OPEN = false; W = null; if (typeof render === "function" && D) render(); return; }
    if (b.hasAttribute("data-save")) { const err = validate(); if (err) return alertErr(err); save(); }
  });
  function alertErr(msg) { const h = document.querySelector(".sform:not(.bkc) .hint, .sfoot .t2"); if (h) { h.textContent = msg; h.classList.add("ko"); } }

  window.openSetup = async function (first) {
    window.SETUP_OPEN = true;
    if (typeof applyTheme === "function") applyTheme("classic"); // le impostazioni hanno sempre la grafica classica / settings always use the classic look
    try {
      const r = await fetch("/api/config", { cache: "no-store" });
      if (r.status === 401) { window.SETUP_OPEN = false; return showLogin(); }
      if (r.status === 403) { window.SETUP_OPEN = false; return; }
      const j = await r.json();
      const cfg = clone(j.impostazioni);
      if (!cfg.fuso_orario) cfg.fuso_orario = j.primo_avvio ? browserTz() : (j.fuso_attivo || browserTz());
      W = { first: first || j.primo_avvio, step: 0, cfg, sec: {}, present: j.segreti || {}, envPw: !!j.password_env, bk: {}, res: {}, version: j.versione, newVersion: j.nuova_versione,
        cals: (j.calendari || []).map((k, i) => ({ ...k, url: "", oi: i })),
        on: { calendario: (j.calendari || []).length > 0, hetzner: !!(j.segreti || {}).hetzner_token } };
      if (!cfg.app) cfg.app = [];
      if (!cfg.dispositivi) cfg.dispositivi = [{ nome: "Server", ip: "127.0.0.1", questo: true, descr: "Hommet" }];
      draw();
    } catch (err) { window.SETUP_OPEN = false; }
  };
})();
